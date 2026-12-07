/** Normalized monitoring values: temperatures in °C, humidity in %, power in kW. */
export type HeatPumpOperatingMode = 'heating' | 'cooling' | 'domestic_hot_water' | 'defrost' | 'standby';
export interface HeatPumpOverview {
	heatPumpId: string;
	model?: string;
	postalReference?: string;
	address?: string;
	online?: boolean | null;
	communicationError?: boolean;
	lastSeen?: string | number | null;
	/** Historical datasets must never be presented as a live connection. */
	historical?: boolean;
	operatingMode?: HeatPumpOperatingMode | null;
	/** Configured functions (P141), distinct from the active operating cycle. */
	configuredMode?: 0 | 1 | 2 | 3 | 4 | null;
	/** false means disabled/unsupported; omitted or null means unknown. */
	modeAvailability?: Partial<Record<HeatPumpOperatingMode, boolean | null>>;
	indoorStatus?: 'heating' | 'cooling' | 'satisfied' | null;
	/** Thermostat demand signals, distinct from the configured operating mode. */
	indoorHeatingActive?: boolean | null;
	indoorCoolingActive?: boolean | null;
	indoorTemperature?: number | null;
	indoorTargetTemperature?: number | null;
	relativeHumidity?: number | null;
	dewPoint?: number | null;
	boilerTemperature?: number | null;
	boilerTargetTemperature?: number | null;
	boilerHysteresis?: number | null;
	boilerHeatingActive?: boolean | null;
	supplyTemperature?: number | null;
	returnTemperature?: number | null;
	outdoorTemperature?: number | null;
	/** Flow rates normalized to L/min. */
	cvFlow?: number | null;
	sourceFlow?: number | null;
	/** Pump speeds in percent, 0–100. */
	cvPumpSpeed?: number | null;
	sourcePumpSpeed?: number | null;
	cvMedium?: 'water' | 'glycol30' | 'unknown';
	sourceMedium?: 'water' | 'glycol30' | 'unknown';
	sourceInletTemperature?: number | null;
	sourceOutletTemperature?: number | null;
	compressorInletTemperature?: number | null;
	compressorOutletTemperature?: number | null;
	compressorFrequency?: number | null;
	electricalPower?: number | null;
	thermalPower?: number | null;
	coolingPower?: number | null;
	cop?: number | null;
	eer?: number | null;
	activeFaults?: { code: string; label?: string }[] | null;
	faultsComplete?: boolean;
}
