import { z } from 'zod';
import { isIP } from 'node:net';
import { referencedKeys, requiredParameters, formulaReferences } from '../../project-dashboard/model.js';

export const projectIdSchema = z
	.string()
	.trim()
	.min(1)
	.max(120)
	.regex(/^[a-zA-Z0-9_-]+$/);
export const productSchema = z.string().regex(/^[a-z][a-z0-9-]{0,39}$/);
const id = z.string().uuid();
const key = z.string().regex(/^(?:[PCEX]\d{1,5}|calc_[a-zA-Z0-9_-]{1,60})$/);
const text = z.string().trim().min(1).max(160);
export const liveWriteSchema = z.object({
	machine: id,
	parameter: z.string().regex(/^P\d{1,5}$/),
	value: z.number().int().min(0).max(65535),
	displayValue: z.number().finite().optional(),
	expectedScale: z.number().finite().positive().optional(),
	expectedValue: z.number().int().min(0).max(65535),
	expectedRegister: z.number().int().min(0).max(65535),
	revision: z.string().uuid(),
	confirm: z.literal(true)
}).strict().refine((input) => (input.displayValue === undefined) === (input.expectedScale === undefined));
export const connectionSettingsSchema = z
	.object({
		protocol: z.enum(['telemetry', 'modbus-tcp', 'modbus-rtu']),
		baudRate: z.union([
			z.literal(9600),
			z.literal(19200),
			z.literal(38400),
			z.literal(57600),
			z.literal(115200)
		]),
		parity: z.enum(['none', 'even', 'odd']),
		stopBits: z.union([z.literal(1), z.literal(2)])
	})
	.strict();
const connection = z
	.object({
		id,
		name: text,
		host: z
			.string()
			.max(45)
			.refine((value) => !value || isIP(value) !== 0),
		port: z.number().int().min(1).max(65535),
		settings: connectionSettingsSchema
	})
	.strict();
const source = z.object({ sourceKey: z.string().max(120), device: z.string().max(120) }).strict();
const machine = z
	.object({
		id,
		name: text,
		productSlug: productSchema,
		connectionId: id,
		slaveId: z.number().int().min(1).max(247),
		source: source.nullable()
	})
	.strict();

// Presentation payloads are inert JSON, never query/update objects or executable HTML.
// Bound every nested object and reject operator/prototype keys and unsafe image URLs.
function safePresentation(value, depth = 0) {
	if (depth > 12) return false;
	if (value === null || typeof value === 'boolean') return true;
	if (typeof value === 'number') return Number.isFinite(value) && Math.abs(value) <= 1e12;
	if (typeof value === 'string') return value.length <= 2000;
	if (Array.isArray(value))
		return value.length <= 300 && value.every((item) => safePresentation(item, depth + 1));
	if (!value || typeof value !== 'object' || Object.keys(value).length > 180) return false;
	return Object.entries(value).every(
		([name, child]) =>
			/^[a-zA-Z0-9_+ -]+$/.test(name) &&
			!['__proto__', 'constructor', 'prototype'].includes(name) &&
			(name !== 'imageUrl' ||
				(typeof child === 'string' &&
					(!child ||
						/^\/(?!\/)/.test(child) ||
						/^https:\/\/res\.cloudinary\.com\//.test(child)))) &&
			safePresentation(child, depth + 1)
	);
}
const cardKeys = new Set(
	'id type title fields rules span column color icon imageUrl imageX imageY imageScale canvasSize drawings kpiStyle label presetId parameterProfile note boilerLayoutVersion energyLayoutVersion showSecondTankSensor legionellaActiveSourceKey legionellaActiveValue legionellaDuration legionellaDurationSourceKey legionellaElapsedSourceKey legionellaEnabledSourceKey legionellaIntervalSourceKey legionellaNextSourceKey legionellaScheduleMode legionellaStartHourSourceKey legionellaTemperature legionellaTemperatureSourceKey legionellaTime legionellaWeekday'.split(
		' '
	)
);
const fieldKeys = new Set(
	'id label sourceKey icon display variant size x y kind text textBold textItalic textColor inheritLabel decimals accentColor activeColor activeLabel activeValue inactiveColor inactiveLabel inactiveValue background backgroundColor bindingHints boilerRole circuitRole commandSourceKey compactCounter compressorRole deltaDirection deltaTargetSourceKey dewPointSourceKey endHourSourceKey energyGroup flowMinimumSourceKey flowSourceKey frequencySourceKey frequencyMaximumSourceKey heatTransferMedium hysteresisMode hysteresisSourceKey iconPosition indoorCoolingSourceKey indoorHeatingSourceKey indoorTargetTemperatureSourceKey indoorTemperatureSourceKey inputLabel marginKind max min modeSourceKey notice options outputLabel progressColorOnly progressZones pumpSourceKey referenceSourceKey relativeHumiditySourceKey returnSourceKey secondarySourceKey section showIcon showLabel showSince startHourSourceKey statusGoodFrom statusMax statusMin statusVariant statusWarningFrom targetSourceKey targetTolerance targetValue optional'.split(
		' '
	)
);
const ruleKeys = new Set(
	'id sourceKey label operator threshold severity activeSince lastTriggeredAt register decodeRegister bindingHints contextKeys'.split(
		' '
	)
);
for (const name of cardKeys) if (name.startsWith('legionella')) fieldKeys.add(name);
fieldKeys.add('progressTarget');
const validReferences = (value) =>
	Object.entries(value).every(
		([name, child]) =>
			!(name === 'sourceKey' || name.endsWith('SourceKey')) ||
			child === '' ||
			key.safeParse(child).success
	);
const bindingHints = z.record(
	z.string().regex(/^(?:sourceKey|[a-zA-Z]+SourceKey)$/),
	z
		.object({
			code: z.string().regex(/^(?:[PCEX]\d{1,5}|calc_[a-zA-Z0-9_-]{1,60})$/),
			aliases: z.array(z.string().max(120)).max(20),
			required: z.boolean()
		})
		.strict()
);
const presentation = (allowed) =>
	z
		.object({
			id: z.string().min(1).max(160),
			label: z.string().max(160),
			bindingHints: bindingHints.optional(),
			contextKeys: z.array(key).max(300).optional(),
			icon: z.string().max(80).optional(),
			display: z
				.enum([
					'legionella',
					'value',
					'margin',
					'schedule',
					'temperature',
					'temperaturePair',
					'mode',
					'equipment',
					'counter',
					'power',
					'boolean',
					'status',
					'progress',
					'rangeStatus'
				])
				.optional(),
			operator: z.enum(['>', '>=', '<', '<=', '==', '!=']).optional(),
			threshold: z.number().finite().optional(),
			severity: z.enum(['info', 'warning', 'error']).optional()
		})
		.passthrough()
		.refine(
			(value) =>
				Object.keys(value).every((name) => allowed.has(name)) &&
				validReferences(value) &&
				safePresentation(value)
		);
const card = z
	.object({
		id: z.string().min(1).max(160),
		type: z.enum([
			'list',
			'metrics',
			'visual',
			'faults',
			'heatpump-flow',
			'compressor',
			'compressor-v2',
			'legionella'
		]),
		title: text,
		fields: z.array(presentation(fieldKeys)).max(150),
		rules: z.array(presentation(ruleKeys)).max(100).optional()
	})
	.passthrough()
	.refine(
		(value) =>
			Object.keys(value).every((key) => cardKeys.has(key)) &&
			validReferences(value) &&
			safePresentation(value)
	);
export const overrideSchema = z
	.object({
		key,
		scale: z.number().finite().positive().max(1000000),
		decimals: z.number().int().min(0).max(2).nullable(),
		unit: z.string().trim().max(30).optional()
	})
	.strict();
const calculation = z
	.object({
		key: z.string().regex(/^calc_[a-zA-Z0-9_-]{1,60}$/),
		label: text,
		left: key,
		right: key,
		operator: z.enum(['+', '-', '*', '/']),
		decimals: z.number().int().min(0).max(2).optional(),
		unit: z.string().max(30)
	})
	.strict();
const logic = z.object({
 key: z.string().regex(/^calc_[a-zA-Z0-9_-]{1,60}$/), label: text, operator: z.literal('logic'), unit: z.literal(''),
 rules: z.array(z.object({
  match: z.enum(['all', 'any']),
  conditions: z.array(z.object({ key, comparator: z.enum(['==', '!=', '>', '>=', '<', '<=']), value: z.number().finite().min(-1e12).max(1e12) }).strict()).min(1).max(8),
  value: z.number().int().min(-1000000).max(1000000), label: text
 }).strict()).min(1).max(16),
 fallback: z.object({ value: z.number().int().min(-1000000).max(1000000), label: text }).strict()
}).strict().refine(value => new Set([...value.rules, value.fallback].map(row => row.value)).size === value.rules.length + 1, 'Elke uitkomst moet een unieke waarde hebben.');
const formula = z.union([calculation, logic]);
const collectionRow = z
	.object({
		key: z.string().regex(/^(?:[PCEX]\d{1,5}|calc_[a-zA-Z0-9_-]{1,60})$/),
		pollSeconds: z.number().int().min(5).max(86400),
		store: z.boolean(),
		mode: z.enum(['every', 'change', 'onChange', 'interval', 'aggregate', 'latest']),
		everyN: z.number().int().min(1).max(10000).optional(),
		intervalSeconds: z.number().int().min(5).max(86400).optional(),
		aggregateSeconds: z.number().int().min(5).max(86400).optional(),
		archiveAfterDays: z.number().int().min(1).max(3650).optional(),
		archiveRetentionDays: z.number().int().min(1).max(36500).nullable().optional()
	})
	.strict();
const chart = z.object({
	id,
	title: text,
	hours: z.union([z.literal(1), z.literal(6), z.literal(12), z.literal(24), z.literal(168)]),
	parameters: z.array(z.object({
		key: z.string().regex(/^(?:[PCEX]\d{1,5}|calc_[a-zA-Z0-9_-]{1,60})$/),
		displayScale: z.number().finite().min(0.001).max(1000)
	}).strict()).min(1).max(6)
}).strict().refine(value => new Set(value.parameters.map(item => item.key)).size === value.parameters.length, 'Dubbele grafiekparameters.');
const template = z
	.object({
		productSlug: productSchema,
		cards: z.array(card).max(60),
		charts: z.array(chart).max(20).optional(),
		chartColumns: z.number().int().min(1).max(3).optional(),
		columns: z.number().int().min(5).max(8),
		radius: z.number().int().min(0).max(24),
		overrides: z.array(overrideSchema).max(1500),
		formulas: z.array(formula).max(100),
		collection: z.array(collectionRow).max(1500),
		retentionDays: z.number().int().min(1).max(3650)
	})
	.strict();
const unique = (items, field) => new Set(items.map((item) => item[field])).size === items.length;
export const configSchema = z
	.object({
		connections: z.array(connection).max(50),
		machines: z.array(machine).max(100),
		templates: z.array(template).max(20)
	})
	.strict()
	.superRefine((config, ctx) => {
		const invalid = (message) => ctx.addIssue({ code: 'custom', message });
		if (
			!unique(config.connections, 'id') ||
			!unique(config.machines, 'id') ||
			!unique(config.templates, 'productSlug')
		)
			invalid('Dubbele verbinding, machine of type.');
		const addresses = new Set();
		const sources = new Set();
		for (const machine of config.machines) {
			const connection = config.connections.find((item) => item.id === machine.connectionId);
			if (!connection || !config.templates.some((item) => item.productSlug === machine.productSlug))
				invalid('Machine mist verbinding of type-inrichting.');
			const address = `${machine.connectionId}:${machine.slaveId}`;
			if (connection?.settings.protocol !== 'telemetry' && addresses.has(address))
				invalid('Slave-adres is al gekoppeld op deze verbinding.');
			addresses.add(address);
			if (machine.source) {
				const source = JSON.stringify(machine.source);
				if (sources.has(source)) invalid('Deze meetbron is al gekoppeld.');
				sources.add(source);
			}
		}
		for (const template of config.templates) {
			if (!unique(template.charts ?? [], 'id')) invalid('Dubbele grafieken.');
			if (
				![template.cards, template.overrides, template.formulas, template.collection].every(
					(rows, index) => unique(rows, index === 0 ? 'id' : 'key')
				)
			)
				invalid('Dubbele blokken of parameters.');
			if (template.cards.some((card) => !unique(card.fields, 'id')))
				invalid('Dubbele velden in een blok.');
			try {
				requiredParameters({
					...template,
					collection: [
						...template.collection,
						...template.formulas.map((item) => ({ key: item.key }))
					]
				});
			} catch {
				invalid('Berekeningen mogen niet naar zichzelf verwijzen.');
			}
		}
	});
export const mutationSchema = z
	.object({ revision: z.string().uuid().nullable(), config: configSchema })
	.strict();

export function validateCatalogReferences(template, catalog) {
	return catalogReferenceError(template, catalog) === null;
}

export function catalogReferenceError(template, catalog) {
	const keys = new Set([
		...catalog.map((item) => item.key),
		...template.formulas.map((item) => item.key)
	]);
	const profile = `Machineprofiel "${template.productSlug}"`;
	for (const chart of template.charts ?? []) {
		if (chart.parameters.some(row => !catalog.some(item => item.key === row.key && ['number', 'boolean'].includes(item.dataType)) && !template.formulas.some(item => item.key === row.key && item.operator === 'logic')))
			return `${profile}: grafiek "${chart.title}" vereist numerieke of aan/uit-bronparameters uit dit profiel.`;
	}
	const references = [
		...template.cards.map((card) => [
			`blok "${card.title}"`, referencedKeys([card])
		]),
		['Dataverzameling', template.collection.map((item) => item.key)],
		['Data en berekeningen (omzettingen)', template.overrides.map((item) => item.key)],
		...template.formulas.map((item) => [
			`berekening "${item.label}" (${item.key})`, formulaReferences(item)
		])
	];
	for (const [location, referencesAtLocation] of references) {
		const missing = [...new Set(referencesAtLocation.filter((key) => !keys.has(key)))];
		if (missing.length) {
			const codes = missing.slice(0, 5).join(', ') + (missing.length > 5 ? ` (+${missing.length - 5} meer)` : '');
			return `${profile}: ${location} verwijst naar onbekende parameter(s): ${codes}. Kies daar een parameter uit dit machineprofiel of verwijder de verwijzing.`;
		}
	}
	// Calculated values already use engineering units and cannot receive another scale.
	const numeric = new Set([
		...catalog.filter((item) => item.dataType === 'number').map((item) => item.key),
		...template.formulas.map((item) => item.key)
	]);
	for (const item of template.collection) {
		if (item.key.startsWith('calc_') && (!template.formulas.some(f => f.key === item.key && f.operator === 'logic') || !['change', 'onChange'].includes(item.mode)))
			return `${profile}: logica kan alleen bij wijziging worden opgeslagen.`;
		if (item.store && item.mode === 'aggregate' && !numeric.has(item.key))
			return `${profile}: aggregatie voor "${item.key}" vereist een numerieke bronparameter.`;
	}
	for (const item of template.overrides) {
		if (!catalog.some((parameter) => parameter.key === item.key))
			return `${profile}: omzetting voor "${item.key}" is niet toegestaan. Een berekende waarde heeft al een eenheid; verwijder de extra omzetting bij Data en berekeningen.`;
	}
	for (const item of template.formulas) {
		const allowed = item.operator === 'logic' ? new Set(catalog.filter(p => ['number', 'boolean'].includes(p.dataType)).map(p => p.key)) : numeric;
		const invalid = [...new Set(formulaReferences(item).filter((key) => !allowed.has(key)))];
		if (invalid.length)
			return `${profile}: berekening "${item.label}" (${item.key}) gebruikt niet-numerieke parameter(s): ${invalid.join(', ')}. Kies numerieke parameters voor deze berekening.`;
	}
	return null;
}
