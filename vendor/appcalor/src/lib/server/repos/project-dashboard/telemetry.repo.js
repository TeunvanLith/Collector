import { connectToDatabase } from '../../db/mongo.js';
import { listTelemetryProjectSources } from '../telemetry.repo.js';

function reading(row, parameter) {
	let value = row.value;
	if (parameter.dataType === 'number') {
		value =
			typeof value === 'number'
				? value
				: typeof value === 'string' && value.trim()
					? Number(value)
					: null;
		if (!Number.isFinite(value)) value = null;
	} else if (parameter.dataType === 'boolean') {
		value = [true, 1, '1', 'true'].includes(value)
			? true
			: [false, 0, '0', 'false'].includes(value)
				? false
				: null;
	}
	return { key: parameter.key, value, timestamp: row.timestamp };
}

// All overview cards share one bounded query instead of one request per machine.
export async function readOverviewValues(projectId, selections) {
	const sources = await listTelemetryProjectSources(projectId);
	const allowed = selections.filter(
		({ machine, catalog }) =>
			machine.source &&
			catalog.some((item) => item.incomingCode) &&
			sources.some((source) => source.sourceKey === machine.source.sourceKey)
	);
	if (!allowed.length) return [];
	const { db } = await connectToDatabase();
	const rows = await db
		.collection('telemetry_latest')
		.find(
			{
				$or: allowed.map(({ machine, catalog }) => ({
					sourceKey: machine.source.sourceKey,
					device: machine.source.device,
					productSlug: machine.productSlug,
					code: { $in: catalog.map((item) => item.incomingCode).filter(Boolean) }
				}))
			},
			{ projection: { _id: 0, sourceKey: 1, device: 1, code: 1, value: 1, timestamp: 1 } }
		)
		// At most 100 machines with 30 overview parameters each.
		.limit(allowed.reduce((total, { catalog }) => total + catalog.length, 0))
		.toArray();
	return allowed.map(({ machine, catalog }) => ({
		machineId: machine.id,
		readings: rows
			.filter(
				(row) => row.sourceKey === machine.source.sourceKey && row.device === machine.source.device
			)
			.map((row) =>
				reading(
					row,
					catalog.find((item) => item.incomingCode === row.code)
				)
			)
	}));
}

export async function discoverProjectMachines(projectId) {
	const sources = await listTelemetryProjectSources(projectId);
	if (!sources.length) return [];
	const { db } = await connectToDatabase();
	return db
		.collection('telemetry_latest')
		.aggregate([
			{ $match: { sourceKey: { $in: sources.map((item) => item.sourceKey) } } },
			{
				$group: {
					_id: { sourceKey: '$sourceKey', device: '$device' },
					productSlug: { $first: '$productSlug' },
					ip: { $first: '$ip' },
					lastReceivedAt: { $max: '$receivedAt' }
				}
			},
			{ $sort: { '_id.device': 1 } },
			{ $limit: 100 },
			{
				$project: {
					_id: 0,
					sourceKey: '$_id.sourceKey',
					device: '$_id.device',
					productSlug: 1,
					ip: 1,
					lastReceivedAt: 1
				}
			}
		])
		.toArray();
}

export async function readMachineValues(projectId, machine, catalog, keys) {
	if (!machine?.source || !keys.length) return [];
	const sources = await listTelemetryProjectSources(projectId);
	if (!sources.some((item) => item.sourceKey === machine.source.sourceKey)) return [];
	const parameters = catalog.filter((item) => keys.includes(item.key) && item.incomingCode);
	if (!parameters.length) return [];
	const { db } = await connectToDatabase();
	const rows = await db
		.collection('telemetry_latest')
		.find(
			{
				sourceKey: machine.source.sourceKey,
				device: machine.source.device,
				productSlug: machine.productSlug,
				code: { $in: parameters.map((item) => item.incomingCode) }
			},
			{ projection: { _id: 0, code: 1, value: 1, timestamp: 1 } }
		)
		.limit(1500)
		.toArray();
	return rows.map((row) =>
		reading(
			row,
			parameters.find((item) => item.incomingCode === row.code)
		)
	);
}
