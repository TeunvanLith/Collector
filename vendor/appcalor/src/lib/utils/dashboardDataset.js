const DATE_KEYS = ['datum', 'datum en tijd', 'Datum', 'Datum en tijd'];

export function parseGraphRows(saved) {
	for (const text of [saved?.outputText, saved?.inputText]) {
		if (typeof text !== 'string' || !text.trim()) continue;
		try {
			let parsed = JSON.parse(text);
			if (typeof parsed === 'string') parsed = JSON.parse(parsed);
			if (Array.isArray(parsed)) return parsed.filter((row) => row && typeof row === 'object');
			if (Array.isArray(parsed?.rows)) return parsed.rows.filter((row) => row && typeof row === 'object');
		} catch {
			// Probeer de volgende opgeslagen representatie.
		}
	}
	return [];
}

export function resolveDatasetDateKey(rows) {
	const keys = new Set(rows.flatMap((row) => Object.keys(row ?? {})));
	return DATE_KEYS.find((key) => keys.has(key))
		?? [...keys].find((key) => String(key).toLowerCase().endsWith('-datum en tijd'))
		?? [...keys].find((key) => String(key).toLowerCase().endsWith('-datum'))
		?? '';
}

export function parseDatasetDate(value) {
	if (!value) return null;
	const text = String(value).trim();
	const parts = text.split('-');
	if (parts.length >= 5) {
		const [year, month, day, hour, minute] = parts.map((part) => Number.parseInt(part, 10));
		if ([year, month, day, hour, minute].every(Number.isFinite)) {
			const date = new Date(year, month - 1, day, hour, minute, 0, 0);
			if (!Number.isNaN(date.getTime())) return date;
		}
	}
	const fallback = new Date(text);
	return Number.isNaN(fallback.getTime()) ? null : fallback;
}

function isMetadataKey(key, dateKey) {
	const lower = String(key).toLowerCase();
	return key === dateKey || key === '#' || lower === 'datum' || lower === 'datum en tijd'
		|| lower.endsWith('-#') || lower.endsWith('-datum') || lower.endsWith('-datum en tijd');
}

function parseValue(value, dataType) {
	if (value == null || value === '') return null;
	if (dataType === 'boolean') return value === true || value === 1 || value === '1' || String(value).toLowerCase() === 'true';
	if (dataType === 'number') {
		const parsed = typeof value === 'number' ? value : Number.parseFloat(String(value).replace(',', '.'));
		return Number.isFinite(parsed) ? parsed : null;
	}
	return String(value);
}

function inferDataType(rows, key) {
	const values = rows.map((row) => row?.[key]).filter((value) => value != null && value !== '').slice(0, 50);
	if (!values.length) return 'string';
	if (values.every((value) => typeof value === 'boolean')) return 'boolean';
	if (values.every((value) => {
		const parsed = typeof value === 'number' ? value : Number.parseFloat(String(value).replace(',', '.'));
		return Number.isFinite(parsed);
	})) return 'number';
	return 'string';
}

function defaultGroup(key) {
	const match = String(key).match(/^([A-D])-/i);
	return match ? `CSV ${match[1].toUpperCase()}` : 'CSV-data';
}

export function getGraphParameterCode(key) {
	const code = String(key ?? '').replace(/^[A-D]-/i, '');
	return code.match(/^[a-z][a-z0-9-]*:([PC]\d{1,5})$/i)?.[1].toUpperCase() ?? code;
}

function defaultAccess(parameter) {
	return String(parameter).toUpperCase().startsWith('P') ? 'readwrite' : 'read';
}

export function buildGraphCatalog(rows, headerMap = {}) {
	const dateKey = resolveDatasetDateKey(rows);
	const keys = [...new Set(rows.flatMap((row) => Object.keys(row ?? {})))].filter((key) => !isMetadataKey(key, dateKey));
	const firstRow = rows[0] ?? {};
	return keys.map((key) => {
		const dataType = inferDataType(rows, key);
		const parameter = getGraphParameterCode(key);
		const description = String(headerMap?.[key] || '');
		return {
			id: key,
			key,
			label: description || parameter,
			parameter,
			description,
			value: parseValue(firstRow[key], dataType),
			unit: '',
			dataType,
			access: defaultAccess(parameter),
			group: defaultGroup(key),
			scale: 1,
			decimals: null,
			valueLabels: {},
			valueColors: {}
		};
	});
}

export function applyDatasetRow(catalog, row) {
	if (!row) return;
	for (const item of catalog) item.value = parseValue(row[item.key], item.dataType);
}

export function buildDatasetHistorySeries(catalog, rows, sourceKeys, hours) {
	if (!rows.length) return [];
	const dateKey = resolveDatasetDateKey(rows);
	const fallbackEnd = Date.now();
	const fallbackStep = 5 * 60 * 1000;
	const times = rows.map((row, index) => parseDatasetDate(row?.[dateKey])?.getTime()
		?? fallbackEnd - (rows.length - 1 - index) * fallbackStep);
	const end = Math.max(...times);
	const start = end - Math.max(1, Number(hours) || 6) * 60 * 60 * 1000;
	return catalog
		.filter((item) => sourceKeys.includes(item.key) && ['number', 'boolean'].includes(item.dataType))
		.map((item) => ({
			key: item.key,
			label: item.label,
			unit: item.unit,
			points: rows.map((row, index) => {
				const raw = parseValue(row?.[item.key], item.dataType);
				const value = raw == null ? null : item.dataType === 'number'
					? Number(raw) * Number(item.scale ?? 1)
					: Number(Boolean(raw));
				return [times[index], Number.isFinite(value) ? value : null];
			}).filter(([time]) => time >= start && time <= end).toSorted((a,b)=>a[0]-b[0])
		}));
}

export function formatDatasetMoment(rows, playbackIndex) {
	const row = rows[Math.max(0, Math.min(rows.length - 1, Number(playbackIndex) || 0))];
	const date = parseDatasetDate(row?.[resolveDatasetDateKey(rows)]);
	return date ? date.toLocaleString('nl-NL', { dateStyle: 'short', timeStyle: 'short' }) : '';
}
