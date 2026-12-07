export const definitionFields = ['label', 'dataType', 'unit', 'decimals', 'scale', 'valueLabels', 'valueColors', 'access', 'group', 'incomingCode'];

export function definitionKey(productSlug, parameter) {
	const product = String(productSlug ?? '').trim().toLowerCase();
	const code = String(parameter ?? '').trim().toUpperCase();
	return /^[a-z][a-z0-9-]{0,39}$/.test(product) && /^[PCEX]\d{1,5}$/.test(code) ? `${product}:${code}` : '';
}

export function identifyDefinition(item, bindings = {}) {
	const binding = bindings[item.key];
	if (binding) return definitionKey(binding.productSlug, binding.parameter);
	const explicit = String(item.definitionKey ?? item.key ?? '').match(/^([a-z][a-z0-9-]*):([PCEX]\d+)$/i);
	return explicit ? definitionKey(explicit[1], explicit[2]) : definitionKey(item.productSlug, item.parameter);
}

export function definitionSettings(item) {
	const values = { unit: '', decimals: null, scale: 1, valueLabels: {}, valueColors: {}, access: 'read', group: '', ...item };
	return Object.fromEntries(definitionFields.filter((field) => values[field] !== undefined).map((field) => [field, JSON.parse(JSON.stringify(values[field]))]));
}

export function effectiveCatalog(catalog, bindings, definitions, overrides) {
	return catalog.map((item) => {
		const key = identifyDefinition(item, bindings);
		const result = { ...item, ...(definitions[key]?.settings ?? {}), ...(overrides[key]?.settings ?? {}), definitionKey: key };
		if (definitions[key] && item.value != null) {
			if (result.dataType === 'number') {
				const text = String(item.value).trim().replace(',', '.');
				result.value = text && Number.isFinite(Number(text)) ? Number(text) : null;
			} else if (result.dataType === 'boolean') {
				const text = String(item.value).trim().toLowerCase();
				result.value = ['true', '1'].includes(text) ? true : ['false', '0'].includes(text) ? false : null;
			} else result.value = String(item.value);
		}
		return result;
	});
}

export function settingsDifference(settings, standard) {
	return Object.fromEntries(definitionFields.filter((key) => settings[key] !== undefined && JSON.stringify(settings[key]) !== JSON.stringify(standard[key])).map((key) => [key, settings[key]]));
}

export function displayDefinitionKey(key) {
	return String(key).replace(/^pro([a-z]+)(\d+):/i, (_, letters, number) => `Pro${letters.toUpperCase()}${number}:`);
}

export function normalizeInstallation(value) {
	return String(value ?? '').trim().toUpperCase().replace(/\s+/g, '');
}

export function nextLabelValue(rows) {
	const last = rows.at(-1)?.value;
	const number = Number(last);
	let next = last !== '' && Number.isSafeInteger(number) ? number + 1 : 0;
	const used = new Set(rows.map((row) => String(row.value)));
	while (used.has(String(next))) next++;
	return String(next);
}

// Existing mappings stay editable; a live reading alone never identifies a status code.
export function canEditValueLabels(item) {
	if (Object.keys(item.valueLabels ?? {}).length) return true;
	return item.dataType === 'number' && !String(item.unit ?? '').trim()
		&& Number(item.scale ?? 1) === 1 && Number(item.decimals ?? 0) === 0;
}
