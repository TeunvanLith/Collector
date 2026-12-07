import { requiredParameters, valueCatalog } from './model.js';
import { proghParameters } from '../data/proghParameters.js';
import {
	adaptHeatPumpOverview,
	communicationTime,
	DEFAULT_STALE_AFTER_MS
} from '../utils/heatPumpOverview.js';

const heatPumpModels = {
	progh6: 'ProGH6',
	progh: 'ProGH',
	progh8: 'ProGH8',
	proah19: 'ProAH19'
};

// Only the measurements used by Basis, Schema and Prestaties. Keep this below
// the existing live Modbus limit of 32; detail layouts remain independent.
const heatPumpKeys = [
	'C80', 'P14', 'X01', 'P144', 'P11', 'C69', 'C70', 'C07', 'C08', 'C02',
	'C17', 'C18', 'P141', 'C19', 'C81', 'C82', 'C13', 'C12', 'C48', 'C49',
	'C03', 'C01', 'C27', 'C42', 'X04', 'X05', 'X06', 'X07', 'X08', 'X09'
];

export function hasHeatPumpOverview(productSlug) {
	return Object.hasOwn(heatPumpModels, productSlug);
}

export function overviewParameters(productSlug, template, catalog) {
	if (!hasHeatPumpOverview(productSlug)) return requiredParameters(template).slice(0, 3);
	const readable = new Set(catalog.filter(item => item.access !== 'write').map(item => item.key));
	return heatPumpKeys.filter(key => readable.has(key));
}

export function projectHeatPumpOverview(machine, project, template, summary, communicationError = false) {
	const readings = summary?.readings ?? [];
	const timestamp = item => communicationTime(item.timestamp instanceof Date ? item.timestamp.getTime() : item.timestamp);
	const times = readings.filter(item => item.value != null)
		.map(timestamp).filter(time => time !== null);
	const lastSeen = times.length ? Math.max(...times) : null;
	// A newly received measurement must not make older status registers look current.
	const coherentReadings = readings.map(item => {
		const time = timestamp(item);
		return time === null || lastSeen - time > DEFAULT_STALE_AFTER_MS
			? { ...item, value: null } : item;
	});
	// Imported machine profiles can have valid readings/scales but no unit metadata.
	// Supply only known display units; never replace configured units or scale factors.
	const parameters = (summary?.catalog ?? []).map(item => ({
		...item,
		unit: item.unit?.trim() || (hasHeatPumpOverview(machine.productSlug) ? proghParameters[item.key]?.unit : '') || ''
	}));
	const catalog = valueCatalog(parameters, { ...template, formulas: [] }, coherentReadings);
	return adaptHeatPumpOverview(catalog, {
		heatPumpId: machine.id,
		model: heatPumpModels[machine.productSlug],
		postalReference: machine.name,
		address: project.address || project.name,
		lastSeen,
		online: lastSeen === null ? null : true,
		communicationError
	});
}
