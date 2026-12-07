export function getDataByKey(data, key) {
	if (!key) return null;
	const item = data.find((entry) => entry.key === key);
	if (!item) return null;
	const mappedValue = getMappedValue(item);
	const mappedColor = getMappedColor(item);
	const value = getTransformedValue(item);
	return { ...item, value, formattedValue: formatDashboardValue(value,item?.decimals), mappedValue, mappedColor };
}

export function formatDashboardValue(value, decimals = null) {
	if (typeof value !== 'number' || !Number.isFinite(value)) return String(value ?? '');
	const parsedDecimals = decimals === null || decimals === undefined || decimals === '' ? null : Number(decimals);
	const count = [0,1,2].includes(parsedDecimals) ? parsedDecimals : 1;
	return value.toLocaleString('nl-NL',{minimumFractionDigits:count,maximumFractionDigits:count});
}

export function getMappedColor(item) {
	if (!item?.valueColors || typeof item.valueColors !== 'object') return undefined;
	const color = item.valueColors[String(item.value ?? '')];
	return typeof color === 'string' && color ? color : undefined;
}

export function getMappedValue(item) {
	if (!item?.valueLabels || typeof item.valueLabels !== 'object') return undefined;
	const key = String(item.value ?? '');
	const label = item.valueLabels[key];
	return typeof label === 'string' && label.trim() ? label.trim() : undefined;
}

export function getTransformedValue(item) {
	if (!item || item.dataType !== 'number') return item?.value;
	if (item.value == null || item.value === '') return null;
	const value = Number(item.value);
	if (!Number.isFinite(value)) return item.value;
	return Number((value * Number(item.scale ?? 1)).toFixed(10));
}

export function getRawValue(displayValue, item) {
	if (item?.dataType !== 'number') return displayValue;
	const scale = Number(item.scale ?? 1);
	return Number(displayValue) / (scale || 1);
}
