import { createHash } from 'node:crypto';
import { collectionPlan, formulaReferences } from '../../project-dashboard/model.js';
import { overviewParameters } from '../../project-dashboard/overview.js';
import { liveValuesSignature } from '../project-dashboard/live-values-core.js';

export function sourceSignature(connection, machine, catalog) {
 return connection && ['modbus-tcp', 'modbus-rtu'].includes(connection.settings.protocol)
  ? liveValuesSignature(connection, machine, catalog)
  : JSON.stringify([machine.source, catalog.map(({ key, incomingCode }) => [key, incomingCode])]);
}

export function machinePlan(machine, template, catalog) {
 const rows = new Map(collectionPlan(template).map(row => [row.key, row]));
 for (const key of overviewParameters(machine.productSlug, template, catalog)) {
  if (!rows.has(key)) rows.set(key, { key, pollSeconds: 30 });
 }
 // Explicit source intervals always win. Missing inputs never become fresh logic observations.
 for (const formula of template.formulas.filter(f => f.operator === 'logic')) {
  const policy = template.collection.find(p => p.key === formula.key && p.store);
  if (!policy) continue;
  for (const key of formulaReferences(formula)) {
   if (template.collection.some(p=>p.key===key)) continue;
   const row = rows.get(key) ?? { key, pollSeconds: policy.pollSeconds };
   rows.set(key, { ...row, pollSeconds: Math.min(row.pollSeconds, policy.pollSeconds) });
  }
 }
 return [...rows.values()].filter(row => catalog.some(item => item.key === row.key));
}

export function dueParameters(plan, deadlines, now) {
 return plan.filter(row => (deadlines.get(row.key) ?? 0) <= now).map(row => row.key);
}

export function advanceDeadlines(plan, keys, deadlines, now) {
 for (const row of plan) if (keys.includes(row.key)) deadlines.set(row.key, now + row.pollSeconds * 1000);
}

export function retentionGroup(policy, days) {
 return JSON.stringify([policy.archiveAfterDays ?? days, policy.archiveRetentionDays ?? null]);
}

export function bundleSamples(bundle, selected) {
 const groups = new Map();
 for (const { reading, policy } of selected) {
  const retentionKey = retentionGroup(policy, bundle.template.retentionDays);
  if (!groups.has(retentionKey)) {
   const [days, archiveDays] = JSON.parse(retentionKey);
   const archiveAt = new Date(+new Date(bundle.cycleAt) + days * 86400000);
   groups.set(retentionKey, {
    _id: createHash('sha256').update(JSON.stringify([bundle.projectId, bundle.machineId, bundle.cycleId, retentionKey])).digest('hex'),
    projectId: bundle.projectId, machineId: bundle.machineId, cycleId: bundle.cycleId,
    cycleAt: new Date(bundle.cycleAt), retentionKey, archiveAt,
    ...(archiveDays == null ? {} : { expiresAt: new Date(+archiveAt + archiveDays * 86400000) }), readings: []
   });
  }
  groups.get(retentionKey).readings.push({ key: reading.key, value: reading.value, timestamp: new Date(reading.timestamp) });
 }
 return [...groups.values()];
}
