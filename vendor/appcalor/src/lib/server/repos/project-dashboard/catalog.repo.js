import { connectToDatabase } from '../../db/mongo.js';
import { listModbusParameters, listModbusParameterTypes } from '../params.repo.js';
import { listDefinitionProducts } from '../dashboardDefinitions.repo.js';
import { productSchema } from '../../project-dashboard/validation.js';
import { modbusParameterOptions } from '../../modbusTest.js';
import { proghParameters } from '../../../data/proghParameters.js';

export async function listProfileTypes() {
	const [parameters, definitions] = await Promise.all([
		listModbusParameterTypes(),
		listDefinitionProducts()
	]);
	return [...new Set([...parameters.map((item) => item.slug), ...definitions])]
		.filter((item) => productSchema.safeParse(item).success)
		.sort()
		.slice(0, 200);
}

export async function readProfileCatalog(slug) {
	const { db } = await connectToDatabase();
	const [lists, definitions] = await Promise.all([
		listModbusParameters(slug, { includeFaultBits: true }),
		db
			.collection('dashboard_definitions')
			.find(
				{ installation: '', productSlug: slug },
				{ projection: { _id: 0, key: 1, settings: 1, revision: 1 } }
			)
			.limit(1500)
			.toArray()
	]);
	const items = new Map();
	const modbusOptions = modbusParameterOptions(lists, slug);
	const writableDefaults = new Set(modbusOptions
		.filter((item) => item.writable).map((item) => item.parameter));
	for (const row of lists.flatMap((item) => item.parameters)) {
		const code = String(row.code ?? '')
			.trim()
			.toUpperCase();
		if (!/^[PCEX]\d{1,5}$/.test(code)) continue;
		items.set(code, {
			key: code,
			definitionKey: `${slug}:${code}`,
			definitionRevision: null,
			parameter: code,
			label: row.name || code,
			register: row.rs485,
			unit: slug === 'progh' && String(proghParameters[code]?.register) === String(row.rs485)
				? proghParameters[code]?.unit ?? '' : '',
			dataType: 'number',
			scale: 1,
			decimals: null,
			access: writableDefaults.has(code) ? 'readwrite' : 'read',
			group: code[0],
			valueLabels: {},
			valueColors: {},
			incomingCode: ''
		});
	}
	for (const definition of definitions) {
		const code = definition.key.split(':')[1];
		if (!/^[PCEX]\d{1,5}$/.test(code)) continue;
		items.set(code, {
			...items.get(code),
			...definition.settings,
			key: code,
			parameter: code,
			definitionKey: definition.key,
			definitionRevision: definition.revision
		});
	}
	return [...items.values()]
		.map((item) => ({
			...item,
			modbusWritable: /^P\d{1,5}$/.test(item.key) && item.access === 'readwrite' &&
				modbusOptions.some((option) => option.parameter === item.key && option.readable &&
					option.address === Number(item.register))
		}))
		.sort((a, b) => a.key.localeCompare(b.key, 'nl', { numeric: true }))
		.slice(0, 1500);
}
