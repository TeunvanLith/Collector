import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { join } from 'node:path';
import { atomicJson } from './buffer.js';
import { machinePlan, sourceSignature, dueParameters, advanceDeadlines } from './plan.js';
import { connectToCollectorDatabase } from '../db/collector.js';
import { connectToDatabase } from '../db/mongo.js';
import { connectToSemsDatabase } from '../db/sems/mongo.js';
import { configSchema } from '../project-dashboard/validation.js';
import { readProfileCatalog } from '../repos/project-dashboard/catalog.repo.js';
import { readMachineValues } from '../repos/project-dashboard/telemetry.repo.js';
import { readLiveModbusValues } from '../project-dashboard/live-values-core.js';
import { mergeLatest, validReading } from '../repos/project-dashboard/latest-core.js';
import { saveBundleHistory, ensureBundleIndexes } from '../repos/sems/bundles.repo.js';

export class Collector {
 constructor(buffer, env = process.env) {
  this.buffer = buffer; this.env = env; this.jobs = []; this.deadlines = new Map(); this.retry = new Map();
  this.status = { instanceId: randomUUID(), startedAt: new Date(), status: 'starting', machines: {}, storageFailures: {}, bufferedBundles: 0 };
 }
 log(event, details = {}) { console.log(JSON.stringify({ at: new Date(), collector: this.status.instanceId, event, ...details })); }
 async refresh() {
  const { db } = await connectToDatabase();
  const { db: dataDb } = await connectToCollectorDatabase();
  if (!this.statusIndexReady) { await dataDb.collection('collector_status').createIndex({ heartbeatAt: -1 }); await dataDb.collection('project_dashboard_latest').createIndex({ projectId: 1, machineId: 1 }); this.statusIndexReady = true; }
  const ids = (this.env.COLLECTOR_PROJECT_IDS ?? '').split(',').map(s=>s.trim()).filter(Boolean);
  if (!ids.length || ids.length > 100 || ids.some(id => !/^[a-zA-Z0-9_-]{1,120}$/.test(id))) throw new Error('COLLECTOR_PROJECT_IDS moet expliciet ingesteld zijn (maximaal 100).');
  const configs = await db.collection('project_dashboard_configs').find({ _id: { $in: ids } }, { projection: { config: 1, revision: 1 } }).limit(100).toArray();
  const snapshots = await dataDb.collection('project_dashboard_latest').find({ projectId: { $in: ids } }, {projection:{projectId:1,machineId:1,'status.historyEnabled':1}}).limit(10000).toArray();
  const jobs = [], catalogs = new Map();
  for (const row of configs) {
   const config = configSchema.parse(row.config);
   for (const machine of config.machines) {
    const template = config.templates.find(t=>t.productSlug === machine.productSlug);
    if (!template) continue;
    if (!catalogs.has(machine.productSlug)) catalogs.set(machine.productSlug, await readProfileCatalog(machine.productSlug));
    const catalog = catalogs.get(machine.productSlug);
    const connection = config.connections.find(c=>c.id === machine.connectionId);
    const signature = sourceSignature(connection, machine, catalog);
    const closeHistory = !template.collection.some(p=>p.store&&p.mode!=='latest') && (snapshots.some(s=>s.projectId===row._id && s.machineId===machine.id && s.status?.historyEnabled) || this.jobs.some(j=>j.projectId===row._id && j.machine.id===machine.id && (j.closeHistory || j.template.collection.some(p=>p.store&&p.mode!=='latest'))));
    jobs.push({ closeHistory, projectId: row._id, machine, template, catalog, connection, signature, revision: row.revision, plan: machinePlan(machine, template, catalog) });
   }
  }
  this.jobs = jobs;
  const active = new Set(jobs.map(j=>`${j.projectId}:${j.machine.id}:${j.revision}:${j.signature}`));
  for (const key of this.deadlines.keys()) if (!active.has(key)) this.deadlines.delete(key);
 }
 async flush() {
  const entries = await this.buffer.entries();
  const blocked = new Set();
  let historyAttempts = 0;
  for (const entry of entries) {
   const b = entry.bundle, key = `${b.projectId}:${b.machineId}`;
   for (const part of ['latestDone','historyDone']) {
    if (entry[part]) continue;
    if (part === 'historyDone' && historyAttempts >= 200) continue;
    const retryKey = `${key}:${part}`;
    if (blocked.has(retryKey) || (this.retry.get(retryKey)?.after ?? 0) > Date.now()) { blocked.add(retryKey); continue; }
    try {
     if (part === 'historyDone') historyAttempts++;
     if (part === 'latestDone') {
      const { db } = await connectToCollectorDatabase();
      await mergeLatest(db, b.projectId, b.machineId, b.signature, b.readings, b.cycleAt, b.status);
      this.status.lastLatestStoredAt = new Date();
     } else {
      if (b.closeHistory || b.template.collection.some(p=>p.store && p.mode !== 'latest')) {
       const connection = await connectToSemsDatabase();
       if (!this.indexesReady) { await ensureBundleIndexes(connection.db); this.indexesReady = true; }
       await saveBundleHistory(connection,b);
      }
      if (b.readings.length && b.template.collection.some(p=>p.store && p.mode !== 'latest')) this.status.lastHistoryStoredAt = new Date();
     }
     await this.buffer.acknowledge(entry, part); this.retry.delete(retryKey);
     if (![...this.retry.keys()].some(k=>k.startsWith(key+':'))) delete this.status.storageFailures[key];
    } catch (failure) {
     const attempts = (this.retry.get(retryKey)?.attempts ?? 0) + 1;
     this.retry.set(retryKey, { attempts, after: Date.now() + Math.min(60000,1000 * 2 ** Math.min(attempts,6)) });
     blocked.add(retryKey);
     this.status.storageFailures[key] = true;
     this.log('storage_failed', { projectId: b.projectId, machineId: b.machineId, part, category: failure.code ?? failure.name });
    }
   }
  }
 }
 async collect(job) {
  const id = `${job.projectId}:${job.machine.id}`;
  const scheduleId = `${id}:${job.revision}:${job.signature}`;
  if (!this.deadlines.has(scheduleId)) this.deadlines.set(scheduleId,new Map());
  const deadlines = this.deadlines.get(scheduleId), now = Date.now();
  const keys = dueParameters(job.plan, deadlines, now);
  if (!keys.length && !job.closeHistory) return;
  if (!await this.buffer.hasCapacity()) { this.status.status = 'degraded'; this.log('buffer_full'); return; }
  if (!keys.length) {
   await this.buffer.put({cycleId:randomUUID(),cycleAt:new Date(now),projectId:job.projectId,machineId:job.machine.id,signature:job.signature,closeHistory:true,template:job.template,catalog:job.catalog,readings:[],status:{historyEnabled:false,state:'idle'}});
   job.closeHistory=false;
   return;
  }
  advanceDeadlines(job.plan, keys, deadlines, now);
  const cycleAt = new Date(now), started = performance.now();
  let readings = [], warnings = [];
  try {
   if (job.connection && ['modbus-tcp','modbus-rtu'].includes(job.connection.settings.protocol)) {
    const result = await readLiveModbusValues(job.connection, job.machine, job.catalog, keys, this.env, null, { scope: `${job.projectId}:${job.revision}` });
    readings = result.readings; warnings = result.warnings;
   } else readings = await readMachineValues(job.projectId,job.machine,job.catalog,keys);
  } catch (failure) { warnings = [failure.code === 'GATEWAY_BLOCKED' ? failure.message : 'Machine-uitlezing mislukt.']; }
  readings = readings.filter(validReading);
  const duration = Math.round(performance.now()-started);
  const stats = this.status.machines[id] ??= { successful: 0, partial: 0, failed: 0, totalDurationMs: 0 };
  const state = readings.length === keys.length && !warnings.length ? 'successful' : readings.length ? 'partial' : 'failed';
  stats.lastState = state;
  stats[state]++; stats.totalDurationMs += duration;
  stats.averageDurationMs = Math.round(stats.totalDurationMs / (stats.successful+stats.partial+stats.failed));
  if (state === 'successful') stats.lastSuccessfulReadAt = new Date();
  if (readings.length) stats.lastMeasurementAt = new Date(Math.max(...readings.map(r=>+new Date(r.timestamp))));
  stats.lastError = warnings[0] ?? null;
  const bundle = { cycleId: randomUUID(), cycleAt, projectId: job.projectId, machineId: job.machine.id, signature: job.signature,
   closeHistory: job.closeHistory, template: job.template, catalog: job.catalog, readings, status: { historyEnabled: job.template.collection.some(p=>p.store && p.mode !== 'latest'), warnings, lastAttemptAt: cycleAt, state } };
  // Persist even failed cycles to report stale values without replacing them.
  await this.buffer.put(bundle);
  job.closeHistory=false;
  this.log('cycle', { projectId: job.projectId, machineId: job.machine.id, state, durationMs: duration, received: readings.length, expected: keys.length });
 }
 async report() {
  const entries = await this.buffer.entries();
  this.status.bufferedBundles = entries.length;
  this.status.oldestBundleAt = entries[0]?.bundle.cycleAt ?? null;
  this.status.heartbeatAt = new Date();
  if (!this.stopping) this.status.status = entries.length || this.refreshFailed || Object.values(this.status.machines).some(m=>m.lastState !== 'successful') ? 'degraded' : 'active';
  await atomicJson(join(this.buffer.directory,'status.json'), this.status);
  try {
   const { db } = await connectToCollectorDatabase();
   await db.collection('collector_status').updateOne({ _id: this.status.instanceId }, { $set: this.status }, { upsert: true });
  } catch { this.log('status_database_unavailable'); }
 }
 async run({ once = false } = {}) {
  let refreshAt = 0, reportAt = 0;
  do {
   if (Date.now() >= refreshAt) {
    try { await this.refresh(); this.refreshFailed = false; }
    catch { this.refreshFailed = true; this.jobs = []; this.log('configuration_unavailable'); }
    refreshAt = Date.now()+30000;
   }
   await this.flush();
   for (const job of this.jobs) { if (this.stopping) break; await this.collect(job); if (Date.now() >= reportAt) { await this.report(); reportAt=Date.now()+10000; } }
   await this.flush();
   if (Date.now() >= reportAt || once || this.stopping) { await this.report(); reportAt=Date.now()+10000; }
   if (once || this.stopping) break;
   await delay(250);
  } while (!this.stopping);
 }
 stop() { this.stopping = true; this.status.status = 'stopping'; }
}
