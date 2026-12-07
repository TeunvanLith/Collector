import { definitionChanges, historyPush } from '../dashboardChanges.js';
import { randomUUID } from 'node:crypto';
import { connectToDatabase } from '../db/mongo.js';

const COLLECTION = 'dashboard_definitions';
let indexPromise;
async function collection() {
	const { db } = await connectToDatabase();
	const result = db.collection(COLLECTION);
	indexPromise ??= Promise.all([
		result.createIndex({ installation: 1, key: 1 }, { unique: true }),
		result.createIndex({ productSlug: 1, 'settings.incomingCode': 1 }, { unique: true, name: 'unique_incoming_code', partialFilterExpression: { installation: '', 'settings.incomingCode': { $type: 'string', $gt: '' } } })
	]).catch((error) => { indexPromise = null; throw error; });
	await indexPromise;
	return result;
}
const projection = { _id: 0, key: 1, settings: 1, revision: 1, installation: 1 };

export async function listDefinitionProducts() {
	return (await (await collection()).aggregate([
		{ $match: { installation: '' } },
		{ $group: { _id: '$productSlug' } }, { $sort: { _id: 1 } }, { $limit: 200 }
	]).toArray()).map((item) => item._id);
}

export async function listDefinitions({ productSlug, keys, after = '', installation = '' }) {
	const filter = keys ? { key: { $in: keys } } : { productSlug, key: { $gt: after } };
	const records = await (await collection()).find({ ...filter, installation: '' }, { projection }).sort({ key: 1 }).limit(101).toArray();
	const items = records.slice(0, 100);
	const overrides = installation && items.length ? await (await collection()).find({ installation, key: { $in: items.map((item) => item.key) } }, { projection }).limit(100).toArray() : [];
	return { items, overrides, next: records.length > 100 ? items.at(-1).key : null };
}

export async function saveDefinition({ key, installation = '', settings, revision }, userId) {
	const coll = await collection();
	if (installation && !await coll.findOne({ installation: '', key }, { projection: { _id: 1 } })) return { missing: true };
 const previous=revision===null?null:await coll.findOne({key,installation,revision},{projection:{settings:1}});
 if(revision!==null&&!previous)return {conflict:true};
	// Older consumers may save a full definition without the new optional field.
	if (!installation && settings.incomingCode === undefined && previous?.settings?.incomingCode !== undefined) settings = { ...settings, incomingCode: previous.settings.incomingCode };
 const changes=definitionChanges(previous?.settings,settings,key,installation,userId);
	const next = { key, installation, productSlug: key.split(':')[0], settings, revision: randomUUID(), updatedAt: new Date(), updatedBy: userId };
	if (revision === null) {
		try { await coll.insertOne({...next,dashboardHistory:changes}); } catch (error) { if (error.code === 11000) return error.keyPattern?.['settings.incomingCode'] ? { codeConflict: true } : { conflict: true }; throw error; }
	} else {
		let result;
		try { result = await coll.updateOne({ key, installation, revision }, { $set: next, ...historyPush(changes) }); }
		catch (error) { if (error.code === 11000) return { codeConflict: true }; throw error; }
		if (!result.matchedCount) return { conflict: true };
	}
	return { item: { key, installation, settings, revision: next.revision } };
}
