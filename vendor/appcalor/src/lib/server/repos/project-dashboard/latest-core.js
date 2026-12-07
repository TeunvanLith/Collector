export function validReading(row) {
 return /^(?:[PCEX]\d{1,5}|calc_[a-zA-Z0-9_-]{1,60})$/.test(row?.key ?? '') &&
  Number.isFinite(+new Date(row.timestamp)) && row.value != null &&
  (typeof row.value === 'boolean' || typeof row.value === 'string' && row.value.length <= 240 || typeof row.value === 'number' && Number.isFinite(row.value));
}

// Atomic per-key merge. Replays never roll a parameter back or erase absent keys.
export async function mergeLatest(db, projectId, machineId, signature, readings, cycleAt = new Date(), status = {}) {
 const incoming = readings.filter(validReading).map(({ key, value, timestamp }) => ({ key, value, timestamp: new Date(timestamp) }));
 const existing = { $cond: [{ $eq: ['$signature', { $literal: signature }] }, { $ifNull: ['$readings', []] }, []] };
 const newerSource = { $or: [{ $eq: ['$signature', { $literal: signature }] }, { $gte: [{ $literal: new Date(cycleAt) }, { $ifNull: ['$cycleAt', new Date(0)] }] }] };
 const merged = { $reduce: { input: { $literal: incoming }, initialValue: existing, in: {
  $let: { vars: { previous: { $arrayElemAt: [{ $filter: { input: '$$value', as: 'old', cond: { $eq: ['$$old.key', '$$this.key'] } } }, 0] } }, in: {
   $cond: [{ $gt: ['$$this.timestamp', { $convert: { input: '$previous.timestamp', to: 'date', onError: new Date(0), onNull: new Date(0) } }] },
    { $concatArrays: [{ $filter: { input: '$$value', as: 'old', cond: { $ne: ['$$old.key', '$$this.key'] } } }, ['$$this']] }, '$$value']
  } }
 } } };
 const update = [{ $set: {
  projectId: { $literal: projectId }, machineId: { $literal: machineId },
  readings: { $cond: [newerSource, merged, '$readings'] },
  signature: { $cond: [newerSource, { $literal: signature }, '$signature'] },
  cycleAt: { $max: [{ $literal: new Date(cycleAt) }, { $ifNull: ['$cycleAt', new Date(0)] }] },
  status: { $cond: [{ $gte: [{ $literal: new Date(cycleAt) }, { $ifNull: ['$cycleAt', new Date(0)] }] }, { $literal: status }, '$status'] },
  updatedAt: '$$NOW'
 } }];
 const collection = db.collection('project_dashboard_latest');
 const filter = { _id: `${projectId}:${machineId}` };
 try { await collection.updateOne(filter, update, { upsert: true }); }
 catch (failure) { if (failure.code !== 11000) throw failure; await collection.updateOne(filter, update); }
}
