import { normalizePresetLayout } from '../data/dashboardPresets.js';

export function formulaReferences(formula) {
 return formula.operator === 'logic' ? [...new Set(formula.rules.flatMap(rule => rule.conditions.map(condition => condition.key)))] : [formula.left, formula.right];
}
const comparisons = { '==': (a,b) => a === b, '!=': (a,b) => a !== b, '>': (a,b) => a > b, '>=': (a,b) => a >= b, '<': (a,b) => a < b, '<=': (a,b) => a <= b };


// Shared, pure dashboard logic. Machine readings never belong in a template.
export const emptyTemplate = (productSlug) => ({
	productSlug,
	cards: [],
	charts: [],
	chartColumns: 2,
	columns: 6,
	radius: 4,
	overrides: [],
	formulas: [],
	collection: [],
	retentionDays: 90
});
export const emptyProjectDashboard = () => ({ connections: [], machines: [], templates: [] });
export const scaleChoices = [
	{ label: '÷100', value: 0.01 },
	{ label: '÷10', value: 0.1 },
	{ label: '×1', value: 1 },
	{ label: '×10', value: 10 },
	{ label: '×100', value: 100 }
];

export function rawParameterValue(value, scale) {
	if (!Number.isFinite(value) || value < 0 || !Number.isFinite(scale) || scale <= 0) return null;
	const raw = value / scale;
	const rounded = Math.round(raw);
	return rounded >= 0 && rounded <= 65535 && Math.abs(raw - rounded) < 1e-7 ? rounded : null;
}

export function referencedKeys(cards) {
	const keys = new Set();
	function walk(value) {
		if (!value || typeof value !== 'object') return;
		for (const [name, child] of Object.entries(value)) {
			if (
				(name === 'sourceKey' || name.endsWith('SourceKey')) &&
				typeof child === 'string' &&
				child
			)
				keys.add(child);
			else if (name === 'contextKeys' && Array.isArray(child))
				child.forEach((key) => keys.add(key));
			else if (typeof child === 'object') walk(child);
		}
	}
	walk(cards.map(card=>card.presetId==='faults'?normalizePresetLayout(card):card));
	return [...keys];
}

export function requiredParameters(template) {
	const formulas = new Map(template.formulas.map((item) => [item.key, item]));
	const required = new Set();
	const visiting = new Set();
	const resolved = new Set();
	function visit(key) {
		if (resolved.has(key)) return;
		if (visiting.has(key)) throw new Error('Een berekening verwijst naar zichzelf.');
		const formula = formulas.get(key);
		if (!formula) {
			required.add(key);
			return;
		}
		visiting.add(key);
		for (const source of formulaReferences(formula)) visit(source);
		visiting.delete(key);
		resolved.add(key);
	}
	for (const key of [
		...referencedKeys(template.cards),
		...template.collection.map((item) => item.key)
	])
		visit(key);
	return [...required];
}

export function valueCatalog(catalog, template, readings = []) {
	const overrides = new Map(template.overrides.map((item) => [item.key, item]));
	const values = new Map(readings.map((item) => [item.key, item]));
	const result = catalog.map((item) => {
		const override = overrides.get(item.key);
		const reading = values.get(item.key);
		return {
			...item,
			...(override ? { scale: override.scale, decimals: override.decimals } : {}),
			...(override?.unit !== undefined ? { unit: override.unit } : {}),
			value: reading?.value ?? null,
			timestamp: reading?.timestamp ?? null
		};
	});
	const byKey = new Map(result.map((item) => [item.key, item]));
	const formulas = new Map(template.formulas.map((item) => [item.key, item]));
	const visiting = new Set();
	function resolve(key) {
		if (byKey.has(key)) return byKey.get(key);
		const formula = formulas.get(key);
		if (!formula || visiting.has(key)) return null;
		visiting.add(key);
		const left = resolve(formula.left),
			right = resolve(formula.right);
		const a = left?.value == null ? null : Number(left.value) * left.scale;
		const b = right?.value == null ? null : Number(right.value) * right.scale;
		let value = null;
		const inputs = formulaReferences(formula).map(resolve);
		if (formula.operator === 'logic') {
			const numbers = new Map(inputs.map(item => [item?.key, item?.value == null || typeof item.value === 'string' && !item.value.trim() || !['number', 'boolean', 'string'].includes(typeof item.value) ? NaN : Number(item.value) * (item.scale ?? 1)]));
			if (inputs.length && inputs.every(item => Number.isFinite(numbers.get(item?.key)))) {
				const match = formula.rules.find(rule => {
					const checks = rule.conditions.map(condition => comparisons[condition.comparator]?.(numbers.get(condition.key), condition.value) ?? false);
					return rule.match === 'any' ? checks.some(Boolean) : checks.every(Boolean);
				});
				value = match ? match.value : formula.fallback.value;
			}
		} else if (a != null && b != null && Number.isFinite(a) && Number.isFinite(b)) {
			value =
				formula.operator === '+'
					? a + b
					: formula.operator === '-'
						? a - b
						: formula.operator === '*'
							? a * b
							: b === 0
								? null
								: a / b;
		}
		const item = {
			key,
			parameter: key,
			label: formula.label,
			unit: formula.unit,
			dataType: 'number',
			access: 'read',
			scale: 1,
			decimals: formula.operator === 'logic' ? 0 : formula.decimals ?? 1,
			group: 'Eigen berekeningen',
			value: Number.isFinite(value) ? value : null,
			isCalculated: true,
			isLogic: formula.operator === 'logic',
			valueLabels: formula.operator === 'logic' ? Object.fromEntries([...formula.rules, formula.fallback].map(rule => [rule.value, rule.label])) : undefined,
			timestamp: inputs.length && inputs.every(item => item?.timestamp && Number.isFinite(+new Date(item.timestamp))) ? new Date(Math.min(...inputs.map(item => +new Date(item.timestamp)))).toISOString() : null
		};
		visiting.delete(key);
		byKey.set(key, item);
		result.push(item);
		return item;
	}
	for (const formula of template.formulas) resolve(formula.key);
	return result;
}

export function displayValue(item) {
	if (item?.value == null) return '—';
	if (item.isLogic) return item.valueLabels[item.value] ?? 'Onbekend';
	if (item.dataType !== 'number') return String(item.value);
	const value = Number(item.value) * item.scale;
	return Number.isFinite(value)
		? value.toLocaleString('nl-NL', {
				maximumFractionDigits: item.decimals ?? 2,
				minimumFractionDigits: item.decimals ?? 0
			})
		: '—';
}

export function collectionPlan(template) {
	const selected = new Map(template.collection.map((item) => [item.key, item]));
	return requiredParameters(template).map((key) => ({
		key,
		pollSeconds: selected.get(key)?.pollSeconds ?? 30,
		store: selected.get(key)?.store ?? false,
		mode: selected.get(key)?.mode ?? 'every'
	}));
}
