import { ensureSemsIndexes } from '../../db/sems/indexes.js';

// Maintenance-only API: db/client are trusted server handles, never browser input.
// Copy and removal commit together; a failed archive cannot remove the source.
export async function archiveSemsHistory({ db, client, now = new Date(), limit = 100, apply = false, collectionName = 'project_dashboard_history' }) {
	if (!(now instanceof Date) || !Number.isFinite(+now) || !Number.isInteger(limit) || limit < 1 || limit > 1000 || typeof apply !== 'boolean')
		throw new Error('Ongeldige archiefinstellingen.');
 if (!['project_dashboard_history','project_dashboard_samples','project_dashboard_periods'].includes(collectionName)) throw new Error('Ongeldige archiefcollectie.');
	if (apply && collectionName === 'project_dashboard_history') await ensureSemsIndexes(db);
	const history = db.collection(collectionName);
	const due = {
		$or: [{ archiveAt: { $lte: now } }, { archiveAt: { $exists: false }, expiresAt: { $lte: now } }],
		// An observed period remains active until a subsequent reading closes it.
		$nor: [{ mode: { $in: ['change', 'onChange'] }, endAt: null }]
	};
	const candidates = await history.find(due).sort({ archiveAt: 1, _id: 1 }).limit(limit).toArray();
	const result = { examined: candidates.length, archived: 0, dryRun: !apply, collections: [] };
	const prepared = new Set();
	const session = apply ? client.startSession() : null;
	try {
		for (const candidate of candidates) {
			const time = new Date(candidate.cycleAt ?? candidate.timestamp ?? candidate.windowStart ?? candidate.startAt);
			if (!Number.isFinite(+time)) throw new Error('Historie zonder geldig archiefjaar.');
			const name = `project_dashboard_archive_${collectionName === 'project_dashboard_history' ? '' : collectionName === 'project_dashboard_samples' ? 'samples_' : 'periods_'}${time.getUTCFullYear()}`;
			if (!prepared.has(name)) {
				if (apply) {
					await db.collection(name).createIndex({ projectId: 1, machineId: 1, key: 1, timestamp: -1 });
					await db.collection(name).createIndex({ projectId: 1, machineId: 1, key: 1, startAt: -1 });
					await db.collection(name).createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
     if (collectionName === 'project_dashboard_samples') await db.collection(name).createIndex({ projectId: 1, machineId: 1, 'readings.key': 1, cycleAt: -1 });
				}
				prepared.add(name);
				result.collections.push(name);
			}
			if (!apply) continue;
			let moved = false;
			await session.withTransaction(async () => {
				moved = false;
				// Recheck eligibility inside the transaction (concurrent collectors/archivers).
				const current = await history.findOne({ ...due, _id: candidate._id }, { session });
				if (!current) return;
				const archived = { ...current, archivedAt: now };
				// Legacy expiresAt meant active retention, NOT final archive deletion.
				if (!current.archiveAt) {
					archived.archiveAt = current.expiresAt;
					delete archived.expiresAt;
				}
				await db.collection(name).replaceOne({ _id: current._id }, archived, { upsert: true, session });
				const deleted = await history.deleteOne({ _id: current._id }, { session });
				if (deleted.deletedCount !== 1) throw new Error('Archiefbron is niet verwijderd.');
				moved = true;
			});
			if (moved) result.archived++;
		}
	} finally { if (session) await session.endSession(); }
	return result;
}
