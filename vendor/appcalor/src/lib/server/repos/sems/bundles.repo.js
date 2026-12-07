import { advanceHistory } from '../../project-dashboard/history.js';
import { valueCatalog } from '../../../project-dashboard/model.js';
import { bundleSamples } from '../../collector/plan.js';

export async function ensureBundleIndexes(db) {
 await Promise.all([
  db.collection('project_dashboard_samples').createIndex({ projectId: 1, machineId: 1, cycleId: 1, retentionKey: 1 }, { unique: true }),
  db.collection('project_dashboard_samples').createIndex({ projectId: 1, machineId: 1, 'readings.key': 1, 'readings.timestamp': -1 }),
  db.collection('project_dashboard_samples').createIndex({ archiveAt: 1 }),
  db.collection('project_dashboard_bundle_state').createIndex({ projectId: 1, machineId: 1 }),
  db.collection('project_dashboard_periods').createIndex({ projectId: 1, machineId: 1, key: 1, startAt: -1 }),
  db.collection('project_dashboard_periods').createIndex({ archiveAt: 1 })
 ]);
}

export async function saveBundleHistory({ db, client }, bundle) {
 const policies = new Map(bundle.template.collection.filter(p => p.store && p.mode !== 'latest').map(p => [p.key, p]));
 if (!policies.size && !bundle.closeHistory) return;
 const derived = valueCatalog(bundle.catalog, bundle.template, bundle.readings).filter(r => r.isLogic && r.value != null && r.timestamp);
 const selected = [...bundle.readings.filter(r => !r.key.startsWith('calc_')), ...derived].filter(r => policies.has(r.key));
 const states = db.collection('project_dashboard_bundle_state');
 const periods = db.collection('project_dashboard_periods');
 const samples = db.collection('project_dashboard_samples');
 const session = client.startSession();
 try {
  for (let attempt = 0; ; attempt++) {
   try {
    await session.withTransaction(async () => {
     const periodic = [];
     // Disabling storage closes existing periods; it never creates an empty sample bundle.
     const openStates = await states.find({ projectId: bundle.projectId, machineId: bundle.machineId, segment: { $ne: null } }, { session }).limit(1500).toArray();
     for (const previous of openStates) {
      if (!previous.segment || policies.has(previous.key)) continue;
      const record = { ...previous.segment, endAt: previous.segment.lastSeenAt, endReason: 'configuration' };
      const recordId = JSON.stringify([previous._id, new Date(record.startAt).toISOString(), record.mode]);
      await periods.replaceOne({ _id: recordId }, { _id: recordId, projectId: bundle.projectId, machineId: bundle.machineId, key: previous.key, ...record }, { upsert: true, session });
      await states.replaceOne({ _id: previous._id }, { ...previous, segment: null }, { session });
     }
     for (const reading of selected) {
      const identity = { projectId: bundle.projectId, machineId: bundle.machineId, key: reading.key };
      const _id = JSON.stringify(Object.values(identity));
      const previous = await states.findOne({ _id }, { session });
      const signature = reading.isLogic ? JSON.stringify([bundle.signature, bundle.template.formulas, bundle.template.overrides, bundle.catalog.map(({ key, scale }) => [key, scale])]) : bundle.signature;
      const next = advanceHistory(previous, reading, policies.get(reading.key), signature, bundle.template.retentionDays);
      if (!next) continue;
      for (const record of [next.closed, next.record].filter(Boolean)) {
       if (record.timestamp) periodic.push({ reading, policy: policies.get(reading.key) });
       else {
        // Existing aggregate decision is retained, not a new aggregation layer.
        const recordId = JSON.stringify([_id, new Date(record.startAt).toISOString(), record.mode]);
        await periods.replaceOne({ _id: recordId }, { _id: recordId, ...identity, ...record }, { upsert: true, session });
       }
      }
      await states.replaceOne({ _id }, { _id, ...identity, ...next.state }, { upsert: true, session });
     }
     for (const record of bundleSamples(bundle, periodic)) {
      await samples.updateOne({ _id: record._id }, { $setOnInsert: record }, { upsert: true, session });
     }
    });
    break;
   } catch (failure) { if (failure.code !== 11000 || attempt >= 2) throw failure; }
  }
 } finally { await session.endSession(); }
}

export async function readBundleHistory(db, projectId, machineId, key, from, to) {
 const identity = { projectId, machineId };
 const [bundles, periods] = await Promise.all([
  db.collection('project_dashboard_samples').find({ ...identity, readings: { $elemMatch: { key, timestamp: { $gte: from, $lte: to } } } },
   { projection: { _id: 0, readings: { $elemMatch: { key } } } }).sort({ 'readings.timestamp': -1 }).limit(1001).maxTimeMS(5000).toArray(),
  db.collection('project_dashboard_periods').find({ ...identity, key, startAt: { $lte: to }, lastSeenAt: { $gte: from } },
   { projection: { _id: 0, value: 1, mean: 1, startAt: 1, lastSeenAt: 1, endAt: 1 } }).sort({ startAt: -1 }).limit(1001).maxTimeMS(5000).toArray()
 ]);
 return { records: [...bundles.slice(0, 1000).flatMap(b => b.readings).filter(r => new Date(r.timestamp) >= from && new Date(r.timestamp) <= to), ...periods.slice(0, 1000)], truncated: bundles.length > 1000 || periods.length > 1000 };
}
