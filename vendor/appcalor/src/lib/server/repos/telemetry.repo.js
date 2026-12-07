import { connectToDatabase } from '../db/mongo.js';
import { normalizeTelemetry, telemetryCatalogItem } from '../telemetry.js';

let indexes;
async function database() {
	const { db } = await connectToDatabase();
	indexes ??= Promise.all([
		db.collection('telemetry_project_sources').createIndex({ sourceKey: 1 }, { unique: true }),
		db.collection('telemetry_project_sources').createIndex({ projectId: 1 }),
		db.collection('telemetry_latest').createIndex({ id: 1 }, { unique: true }),
		db.collection('telemetry_latest').createIndex({ sourceKey: 1, house: 1, id: 1 }),
		db.collection('telemetry_rate_limits').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })
	]).catch(error => { indexes = null; throw error; });
	await indexes;
	return db;
}

export async function allowTelemetryRequest() {
	const db = await database();
	const minute = Math.floor(Date.now() / 60000);
	const result = await db.collection('telemetry_rate_limits').findOneAndUpdate(
		{ _id: `ingest:${minute}` }, { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((minute + 2) * 60000) } }, { upsert: true, returnDocument: 'after' });
	return result.value.count <= 120;
}

export async function listTelemetryProjectSources(projectId) {
	return (await database()).collection('telemetry_project_sources').find({ projectId }, { projection: { _id: 0, sourceKey: 1, ipPrefix: 1, namePrefix: 1 } }).limit(100).toArray();
}

export async function bindTelemetryProject({ projectId, ipPrefix, namePrefix }) {
	const db = await database();
	const sourceKey = `${ipPrefix}|${namePrefix}`;
	try {
		await db.collection('telemetry_project_sources').updateOne({ sourceKey, projectId }, { $setOnInsert: { sourceKey, projectId, ipPrefix, namePrefix } }, { upsert: true });
		return true;
	} catch (error) { if (error.code === 11000) return false; throw error; }
}

export async function ingestTelemetry(batch, allowedProjects) {
	const db = await database();
	const rows = batch.map(normalizeTelemetry);
	const sources = await db.collection('telemetry_project_sources').find({ sourceKey: { $in: [...new Set(rows.map(row => row.sourceKey))] } }).toArray();
	if (sources.some(source => !allowedProjects.includes(source.projectId))) return { forbidden: true };
	for (const row of rows) {
		// Atomic timestamp comparison: delayed/duplicate packets never roll a value back.
		const newer = { $gt: [{ $literal: row.timestamp }, { $ifNull: ['$timestamp', new Date(0)] }] };
		const fields = Object.fromEntries(Object.entries({ ...row, receivedAt: new Date() }).map(([key, value]) => [key, { $cond: [newer, { $literal: value }, `$${key}`] }]));
		try { await db.collection('telemetry_latest').updateOne({ id: row.id }, [{ $set: fields }], { upsert: true }); }
		catch (error) {
			if (error.code !== 11000) throw error;
			await db.collection('telemetry_latest').updateOne({ id: row.id }, [{ $set: fields }]);
		}
	}
	return { accepted: rows.length };
}

export async function readLiveTelemetry({ projectId, unassigned = false, house = '', status = 'linked', after = '' }) {
	const db = await database();
	const sources = unassigned ? [] : await listTelemetryProjectSources(projectId);
	const base = unassigned ? [
		{ $lookup: { from: 'telemetry_project_sources', localField: 'sourceKey', foreignField: 'sourceKey', as: 'projectSources' } },
		{ $match: { 'projectSources.0': { $exists: false } } }
	] : [{ $match: { sourceKey: { $in: sources.map(source => source.sourceKey) } } }];
	const definitionLookup = { $lookup: { from: 'dashboard_definitions', let: { product: '$productSlug', code: '$code' }, pipeline: [
		{ $match: { installation: '', $expr: { $and: [{ $eq: ['$productSlug', '$$product'] }, { $eq: ['$settings.incomingCode', '$$code'] }] } } },
		{ $project: { _id: 0, key: 1, settings: 1 } }, { $limit: 1 }
	], as: 'definitions' } };
	const result = await db.collection('telemetry_latest').aggregate([...base, { $facet: {
		houses: [{ $group: { _id: '$house' } }, { $sort: { _id: 1 } }, { $limit: 500 }],
		rows: [
			{ $match: { ...(house ? { house } : {}), ...(after ? { id: { $gt: after } } : {}) } },
			definitionLookup,
			...(!unassigned ? [{ $match: { 'definitions.0': { $exists: status === 'linked' } } }] : []),
			{ $sort: { id: 1 } }, { $limit: 101 },
			{ $project: { _id: 0, id: 1, sourceKey: 1, house: 1, device: 1, ip: 1, productSlug: 1, installation: 1, code: 1, value: 1, timestamp: 1, receivedAt: 1, definition: { $arrayElemAt: ['$definitions', 0] } } }
		]
	} }]).next();
	const rows = result.rows.slice(0, 100).map(telemetryCatalogItem).map(row => unassigned ? { ...row, linked: false, reason: 'Project is nog niet gekoppeld.' } : row);
	return { items: rows, houses: result.houses.map(item => item._id), sources, next: result.rows.length > 100 ? rows.at(-1).id : null };
}
