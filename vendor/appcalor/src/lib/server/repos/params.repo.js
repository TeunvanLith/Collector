import { ObjectId } from 'mongodb';
import { connectToDatabase } from '../db/mongo.js';

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function createParams(doc) {
  const { db } = await connectToDatabase();
  const now = new Date();

  const insert = { ...doc, createdAt: now, updatedAt: now };
  const res = await db.collection('params').insertOne(insert);
  return { ...insert, _id: res.insertedId };
}

export async function listParams({ page = 1, limit = 50, type, slug, tags, includeHistory = false } = {}) {
  const { db } = await connectToDatabase();
  const q = {};
  const and = [];
  const normalizedType = type ? String(type).trim().toUpperCase() : '';
  const normalizedSlug = slug ? String(slug).trim().toLowerCase() : '';

  if (!includeHistory) {
    and.push({ $or: [{ isLatest: true }, { isLatest: { $exists: false } }] });
  }

  if (normalizedSlug && normalizedType) {
    and.push({
      $or: [
        { groupKey: `${normalizedSlug}:${normalizedType}` },
        { slug: normalizedSlug, type: normalizedType },
        { slug: normalizedSlug, type }
      ]
    });
  } else {
    if (normalizedSlug) {
      and.push({ slug: { $regex: `^${escapeRegex(normalizedSlug)}$`, $options: 'i' } });
    }
    if (normalizedType) {
      and.push({ type: normalizedType });
    }
  }

  if (tags) and.push({ tags });
  if (and.length > 0) q.$and = and;

  const cursor = db.collection('params').find(q).sort({ createdAt: -1 });
  const total = await db.collection('params').countDocuments(q);

  const items = await cursor.skip((page - 1) * limit).limit(limit).toArray();

  return { items, total, page, pages: Math.ceil(total / limit) };
}

export async function getParamsById(id) {
  const { db } = await connectToDatabase();
  return db.collection('params').findOne({ _id: new ObjectId(id) });
}

export async function getLatestParamsByGroup(groupKey, slug, type) {
  const { db } = await connectToDatabase();
  const q = groupKey ? { groupKey } : { slug, type };
  return db.collection('params').find(q).sort({ version: -1, createdAt: -1 }).limit(1).next();
}

export async function markParamsNotLatest(groupKey, slug, type) {
  const { db } = await connectToDatabase();
  const q = groupKey
    ? { $or: [{ groupKey }, { slug, type }] }
    : { slug, type };
  await db.collection('params').updateMany(q, { $set: { isLatest: false } });
}

export async function getParamsBySlug(slug) {
  const { db } = await connectToDatabase();
  return db.collection('params').find({ slug }).toArray();
}

export async function listLatestParamsBySlug(slug) {
  const { db } = await connectToDatabase();
  const q = {
    slug,
    $or: [{ isLatest: true }, { isLatest: { $exists: false } }]
  };

  const items = await db
    .collection('params')
    .find(q)
    .sort({ version: -1, createdAt: -1 })
    .toArray();

  const latestByType = new Map();
  for (const item of items) {
    if (!latestByType.has(item.type)) {
      latestByType.set(item.type, item);
    }
  }

  return Array.from(latestByType.values());
}

export async function updateParamsById(id, updates) {
  const { db } = await connectToDatabase();

  const res = await db.collection('params').findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: { ...updates, updatedAt: new Date() } },
    { returnDocument: 'after' }
  );

  return res.value;
}

// Alleen de actuele catalogusvelden die de handmatige Modbus-test nodig heeft.
export async function listModbusParameterTypes() {
  const { db } = await connectToDatabase();
  return db.collection('params').aggregate([
    { $match: { type: { $in: ['P', 'C', 'E'] }, slug: { $type: 'string' }, $or: [{ isLatest: true }, { isLatest: { $exists: false } }] } },
    { $group: { _id: '$slug' } },
    { $sort: { _id: 1 } },
    { $limit: 200 },
    { $project: { _id: 0, slug: '$_id' } }
  ]).toArray();
}

export async function listModbusParameters(slug, { includeFaultBits = false } = {}) {
  const { db } = await connectToDatabase();
  const documents = await db.collection('params').aggregate([
    { $match: { slug, type: { $in: ['P', 'C', 'E'] }, $or: [{ isLatest: true }, { isLatest: { $exists: false } }] } },
    { $sort: { version: -1, createdAt: -1, _id: -1 } },
    { $group: { _id: '$type', parameters: { $first: '$parameters' } } },
    { $sort: { _id: 1 } },
    { $limit: 3 },
    { $project: { _id: 0, type: '$_id', parameters: { $map: {
      input: { $slice: [{ $ifNull: ['$parameters', []] }, 500] }, as: 'row',
      in: { code: '$$row.code', rs485: '$$row.rs485', name: { $ifNull: ['$$row.definitie_nl', '$$row.definitie'] }, range: { $ifNull: ['$$row.bereik_nl', '$$row.bereik'] } }
    } } } }
  ]).toArray();
  // P1-P9 fault bits are distinct from settings P01-P09. Project dashboards
  // can read these bits; the manual Modbus test only supports whole registers.
  // Keep ambiguous codes such as P11 excluded: that also names a P setting.
  const settingCodes = new Set(documents.filter(doc => doc.type === 'P')
    .flatMap(doc => doc.parameters.map(row => String(row.code ?? '').trim().toUpperCase())));
  return documents.map(({ type, parameters }) => ({
    parameters: type === 'E'
      ? parameters.filter(row => {
        const code = String(row.code ?? '').trim().toUpperCase();
        return !/^P\d{1,5}$/.test(code) ||
          (includeFaultBits && /^P\d$/.test(code) && !settingCodes.has(code));
      })
      : parameters
  }));
}
