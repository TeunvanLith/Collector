let indexes;

// Stop the old deletion policy before storing archive-eligible records. No documents are deleted.
async function removeLegacyTtl(db, name) {
 const collection = db.collection(name);
 let existing;
 try { existing = await collection.listIndexes().toArray(); }
 catch (error) { if (error.code === 26) return; throw error; }
 for (const index of existing) {
  if (index.expireAfterSeconds !== undefined && Object.keys(index.key).length === 1 && index.key.expiresAt === 1)
   await collection.dropIndex(index.name).catch(error => { if (![26, 27].includes(error.code)) throw error; });
 }
}

export async function ensureSemsIndexes(db) {
 indexes ??= (async () => {
  await removeLegacyTtl(db, 'project_dashboard_history');
  await removeLegacyTtl(db, 'project_dashboard_history_state');
  await Promise.all([
   db.collection('project_dashboard_history').createIndex({ projectId: 1, machineId: 1, key: 1, startAt: -1 }),
   db.collection('project_dashboard_history').createIndex({ projectId: 1, machineId: 1, key: 1, timestamp: -1 }),
   db.collection('project_dashboard_history').createIndex({ archiveAt: 1 }),
   db.collection('project_dashboard_history').createIndex({ expiresAt: 1 }),
   db.collection('project_dashboard_latest').createIndex({ projectId: 1, machineId: 1, key: 1 })
  ]);
 })().catch(error => { indexes = undefined; throw error; });
 await indexes;
}
