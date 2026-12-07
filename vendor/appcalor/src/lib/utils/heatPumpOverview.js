import { getDataByKey } from './dataResolver.js';
import { createPresetCard, parameterCode, sourceScope } from '../data/dashboardPresets.js';
import { decodeFaultRegister } from './dashboardFaults.js';
import { pumpSpeed, thermostatDemand, indoorClimateReading } from './dashboardReadouts.js';

/** @typedef {import('./heatPumpOverview.types').HeatPumpOverview} HeatPumpOverview */
/** @typedef {import('./heatPumpOverview.types').HeatPumpOperatingMode} HeatPumpOperatingMode */

/** @type {HeatPumpOperatingMode[]} */
export const overviewModes = ['heating', 'cooling', 'domestic_hot_water', 'defrost', 'standby'];
/** Rotate the fixed circular order, keeping the current mode in the third slot. */
export function centeredOverviewModes(activeMode) {
	const index = overviewModes.indexOf(activeMode);
	return index < 0 ? [...overviewModes] : overviewModes.map((_, offset) => overviewModes[(index - 2 + offset + overviewModes.length) % overviewModes.length]);
}
export const DEFAULT_STALE_AFTER_MS = 5 * 60 * 1000;
const finite = value => typeof value === 'number' && Number.isFinite(value) ? value : null;
const positive = value => finite(value) !== null && value > 0 ? value : null;
const nonnegative = value => finite(value) !== null && value >= 0 ? value : null;

export function communicationTime(value) {
	if (value == null || value === '' || !['string', 'number'].includes(typeof value)) return null;
	const time = new Date(value).getTime();
	return Number.isFinite(time) ? time : null;
}

/** Five minutes is a presentation default, overridable for the device's reporting interval. */
export function heatPumpConnection(pump, now, staleAfterMs = DEFAULT_STALE_AFTER_MS) {
	const time = communicationTime(pump.lastSeen);
	if (pump.historical) return { kind: 'historical', label: 'Historisch', current: false };
	if (pump.communicationError === true) return { kind: 'error', label: 'Communicatiefout', current: false };
	if (pump.online === false) return { kind: 'offline', label: 'Offline', current: false };
	if (time === null || !Number.isFinite(now) || time > now + 60000) return { kind: 'unknown', label: 'Verbinding onbekend', current: false };
	const limit = positive(staleAfterMs) ?? DEFAULT_STALE_AFTER_MS;
	if (now - time > limit) return { kind: 'stale', label: 'Data verouderd', current: false };
	return pump.online === true
		? { kind: 'online', label: 'Online', current: true }
		: { kind: 'unknown', label: 'Verbinding onbekend', current: false };
}

export function boilerBand(actual, target, hysteresis) {
	const value = finite(actual), upper = finite(target), width = positive(hysteresis);
	if (upper === null || width === null) return { lower: null, upper, percent: null };
	const lower = upper - width;
	return { lower, upper, percent: value === null ? null : Math.max(0, Math.min(100, (value - lower) / width * 100)) };
}

/** A snapshot cannot reconstruct the hysteresis latch. Never infer heat demand from temperature. */
export function boilerStatus(pump, current = true) {
	if (!current) return 'Regelstatus niet actueel';
	if (pump.boilerHeatingActive === true) return 'Aan het verwarmen';
	if (pump.boilerHeatingActive === false) return 'Op temperatuur / hysterese';
	if (pump.operatingMode === 'domestic_hot_water') return 'Aan het verwarmen';
	return 'Warmtevraag onbekend';
}

export function coolingDewPoint(pump) {
	if (pump.operatingMode !== 'cooling') return null;
	if (finite(pump.dewPoint) !== null) return pump.dewPoint;
	const temperature = finite(pump.indoorTemperature), humidity = finite(pump.relativeHumidity);
	// Magnus over water, restricted to a sensible indoor measurement range.
	if (temperature === null || temperature < -40 || temperature > 60 || humidity === null || humidity <= 0 || humidity > 100) return null;
	const gamma = Math.log(humidity / 100) + 17.62 * temperature / (243.12 + temperature);
	return 243.12 * gamma / (17.62 - gamma);
}

export function heatPumpPerformance(pump, current = true) {
	const cooling = pump.operatingMode === 'cooling';
	const electrical = nonnegative(pump.electricalPower);
	const output = nonnegative(cooling ? pump.coolingPower : pump.thermalPower);
	const reported = positive(cooling ? pump.eer : pump.cop);
	const running = ['heating', 'domestic_hot_water', 'cooling'].includes(pump.operatingMode);
	return {
		cooling, electrical, output,
		ratio: current && running ? reported ?? (positive(electrical) !== null && positive(output) !== null ? output / electrical : null) : null
	};
}

/**
 * Small adapter for the existing engineering-value catalog; no sample fallbacks.
 * P141 is a configured mode, C68 has ambiguous units, and compressor power is not
 * total electrical input: none of those is silently treated as live operation.
 * Explicit bindings can point at confirmed telemetry keys. All keys stay in scope.
 * @param {Array} data
 * @param {HeatPumpOverview} identity
 * @param {{scope?: string, bindings?: Record<string, string>}} options
 * @returns {HeatPumpOverview}
 */
export function adaptHeatPumpOverview(data, identity, { scope = 'main', bindings = {} } = {}) {
	const catalog = data.filter(item => sourceScope(item) === scope);
	const read = (field, code, aliases = []) => {
		const explicit = Object.prototype.hasOwnProperty.call(bindings, field);
		const matches = explicit ? catalog.filter(item => item.key === bindings[field])
			: catalog.filter(item => aliases.includes(item.key) || code && parameterCode(item) === code);
		return matches.length === 1 ? getDataByKey(catalog, matches[0].key) : null;
	};
	const measure = (field, code, aliases, units) => {
		const item = read(field, code, aliases);
		return item && units.includes(item.unit) ? finite(item.value) : null;
	};
	const temperature = (field, code, aliases = []) => measure(field, code, aliases, ['°C']);
	const flow = (field, code, aliases) => {
		const item = read(field, code, aliases);
		const factors = { 'L/min': 1, 'l/min': 1, 'l/m': 1, 'm³/h': 1000 / 60, 'm3/h': 1000 / 60, 'L/s': 60, 'l/s': 60 };
		const value = nonnegative(item?.value);
		return value !== null && Object.hasOwn(factors, item?.unit) ? value * factors[item.unit] : null;
	};
	const power = field => {
		const item = read(field, null, [field]);
		const value = nonnegative(item?.value);
		return value === null ? null : item.unit === 'kW' ? value : item.unit === 'W' ? value / 1000 : null;
	};
	const boolean = field => {
		const value = read(field, null, [field])?.value;
		return [true, 1, '1'].includes(value) ? true : [false, 0, '0'].includes(value) ? false : null;
	};
	const operatingMode = read('operatingMode', null, ['operatingMode'])?.value;
	const heat = thermostatDemand(read('indoorHeatingActive', 'C17', ['thermostat_heating'])?.value);
	const cool = thermostatDemand(read('indoorCoolingActive', 'C18', ['thermostat_cooling'])?.value);
	const mode = overviewModes.includes(operatingMode) ? operatingMode : null;
	// P141 describes enabled functions, never the currently running cycle.
	const configured = read('configuredMode', 'P141')?.value;
	const configuredModes = { 0: ['cooling'], 1: ['heating'], 2: ['domestic_hot_water'], 3: ['cooling', 'domestic_hot_water'], 4: ['heating', 'domestic_hot_water'] };
	const enabled = typeof configured === 'number' ? configuredModes[configured] : null;
	const modeAvailability = { ...identity.modeAvailability };
	for (const [id, field] of [['heating', 'heatingEnabled'], ['cooling', 'coolingEnabled'], ['domestic_hot_water', 'domesticHotWaterEnabled'], ['defrost', 'defrostEnabled'], ['standby', 'standbyEnabled']]) {
		const explicit = boolean(field);
		if (explicit !== null) modeAvailability[id] = explicit;
		else if (enabled && ['heating', 'cooling', 'domestic_hot_water'].includes(id)) modeAvailability[id] = enabled.includes(id);
	}
	// C19 reports a separate tap-water lockout (0 released, 1 disabled).
	if (read('tapWaterLockout', 'C19')?.value === 1) modeAvailability.domestic_hot_water = false;
	const registers = Array.from({ length: 6 }, (_, index) => {
		const item = read('fault' + index, 'X0' + (index + 4), ['error_' + (index + 1)]);
		return !item || Number(item.scale ?? 1) !== 1 ? null : decodeFaultRegister(item.value, 283 + index);
	});
	const faults = registers.flatMap(messages => (messages ?? []).map(message => ({ code: message.codes || `Bit ${message.bit}`, label: message.label })));
	return {
		...identity,
		operatingMode: mode,
		configuredMode: typeof configured === 'number' && Object.hasOwn(configuredModes, configured) ? configured : null,
		modeAvailability,
		indoorStatus: heat === true && cool === false ? 'heating' : cool === true && heat === false ? 'cooling' : heat === false && cool === false ? 'satisfied' : null,
		indoorHeatingActive: heat,
		indoorCoolingActive: cool,
		indoorTemperature: temperature('indoorTemperature', 'C80', ['room_temperature']),
		indoorTargetTemperature: temperature('indoorTargetTemperature', 'P14', ['room_target']),
		relativeHumidity: measure('relativeHumidity', 'C81', ['room_humidity'], ['%']),
		// Match the dashboard's C82 readout: blank unit metadata is allowed,
		// but an explicitly incompatible unit must never be shown as Celsius.
		dewPoint: indoorClimateReading(read('dewPoint', 'C82'), '°C'),
		boilerTemperature: temperature('boilerTemperature', 'X01', ['tapwater_temperature']),
		boilerTargetTemperature: temperature('boilerTargetTemperature', 'P144', ['tapwater_target']),
		boilerHysteresis: measure('boilerHysteresis', 'P11', ['tapwater_hysteresis'], ['K', '°C']),
		boilerHeatingActive: boolean('boilerHeatingActive'),
		supplyTemperature: temperature('supplyTemperature', 'C69', ['cv_out']),
		returnTemperature: temperature('returnTemperature', 'C70', ['cv_in']),
		outdoorTemperature: temperature('outdoorTemperature', 'C02', ['ambient_temperature']),
		cvFlow: flow('cvFlow', 'C13', ['cv_flow']),
		sourceFlow: flow('sourceFlow', 'C12', ['bron_flow']),
		cvPumpSpeed: pumpSpeed(read('cvPumpSpeed', 'C48', ['cv_pump_speed'])),
		sourcePumpSpeed: pumpSpeed(read('sourcePumpSpeed', 'C49', ['bron_pump_speed'])),
		sourceInletTemperature: temperature('sourceInletTemperature', 'C07', ['bron_in']),
		sourceOutletTemperature: temperature('sourceOutletTemperature', 'C08', ['bron_out']),
		compressorInletTemperature: temperature('compressorInletTemperature', 'C03', ['compressor_in']),
		compressorOutletTemperature: temperature('compressorOutletTemperature', 'C01', ['compressor_out']),
		compressorFrequency: nonnegative(measure('compressorFrequency', 'C27', ['compressor_frequency'], ['Hz'])),
		electricalPower: power('electricalPower'), thermalPower: power('thermalPower'), coolingPower: power('coolingPower'),
		cop: measure('cop', mode === 'cooling' ? null : 'C42', ['cop'], ['', 'COP']),
		eer: measure('eer', mode === 'cooling' ? 'C42' : null, ['eer'], ['', 'EER']),
		activeFaults: registers.some(messages => messages !== null) ? faults : null,
		faultsComplete: registers.every(messages => messages !== null)
	};
}

/** Feed the existing schematic with normalized engineering values, without raw-data fallbacks. */
export function heatPumpDiagram(pump) {
	const fields = [
		['C80', 'indoorTemperature', '°C'], ['P14', 'indoorTargetTemperature', '°C'],
		['C81', 'relativeHumidity', '%'], ['C82', 'dewPoint', '°C'],
		['C17', 'indoorHeatingActive', ''], ['C18', 'indoorCoolingActive', ''],
		['C70', 'returnTemperature', '°C'], ['C69', 'supplyTemperature', '°C'],
		['C07', 'sourceInletTemperature', '°C'], ['C08', 'sourceOutletTemperature', '°C'],
		['C03', 'compressorInletTemperature', '°C'], ['C01', 'compressorOutletTemperature', '°C'],
		['C27', 'compressorFrequency', 'Hz'], ['C13', 'cvFlow', 'L/min'], ['C12', 'sourceFlow', 'L/min'],
		['C48', 'cvPumpSpeed', '%'], ['C49', 'sourcePumpSpeed', '%'],
		['P141', 'configuredMode', '']
	];
	const data = fields.filter(([, field]) => field !== 'dewPoint' || Object.hasOwn(pump, field)).map(([key, field, unit]) => ({
		key, parameter: key, value: ['indoorHeatingActive','indoorCoolingActive'].includes(field) ? (thermostatDemand(pump[field])===null?null:Number(thermostatDemand(pump[field]))) : finite(pump[field]), unit, scale: 1, dataType: 'number'
	}));
	let id = 0;
	const card = createPresetCard('heatpump-flow', data, 'main', () => `${pump.heatPumpId}-schema-${id++}`);
	card.fields[0].heatTransferMedium = pump.cvMedium ?? 'water';
	card.fields[2].heatTransferMedium = pump.sourceMedium ?? 'glycol30';
	return { card, data };
}
