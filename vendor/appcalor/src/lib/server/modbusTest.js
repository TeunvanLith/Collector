import { z } from 'zod';
import { proghParameters } from '../data/proghParameters.js';

export const modbusSlugSchema = z.string().regex(/^[a-z][a-z0-9-]{0,79}$/);
export const modbusSelectionSchema = z.object({
	slug: modbusSlugSchema,
	parameters: z.array(z.string().regex(/^[PCE]\d{1,5}$/)).min(1).max(10)
		.refine(codes => new Set(codes).size === codes.length)
}).strict();

const rawValue = z.string().regex(/^\d{1,5}$/).transform(Number).pipe(z.number().int().min(0).max(65535));
export const modbusWriteSchema = z.object({
	slug: modbusSlugSchema,
	parameter: z.string().regex(/^P\d{1,5}$/),
	value: rawValue,
	expectedValue: rawValue,
	confirm: z.literal('yes')
}).strict();

export function modbusParameterOptions(documents, slug = '') {
	const rows = documents.flatMap(document => document.parameters ?? []);
	const counts = new Map();
	for (const row of rows) counts.set(row.code, (counts.get(row.code) ?? 0) + 1);
	return rows.filter(row => typeof row.code === 'string' && /^[PCE]\d{1,5}$/.test(row.code)).map(row => {
		const text = typeof row.rs485 === 'number' || typeof row.rs485 === 'string' ? String(row.rs485) : '';
		const address = /^\d+$/.test(text) && Number(text) <= 65535 ? Number(text) : null;
		const reason = counts.get(row.code) !== 1 ? 'Dubbele parametercode in de database.'
			: address === null ? 'Geen enkelvoudig registeradres; bitvelden worden nog niet ondersteund.' : '';
		// Schrijfrechten niet afleiden uit alleen een P-code. Gebruik uitsluitend
		// expliciete ProGH-definities met een overeenkomend databaseadres.
		const definition = slug === 'progh' ? proghParameters[row.code] : null;
		const writable = !reason && /^P\d+$/.test(row.code) && definition?.access === 'readwrite' && definition.register === address;
		return {
			parameter: row.code,
			name: typeof row.name === 'string' ? row.name.slice(0, 240) : row.code,
			address,
			functionCode: 3,
			readable: !reason,
			writable,
			writeFunctionCode: writable ? 6 : null,
			range: typeof row.range === 'string' ? row.range.slice(0, 240) : '',
			reason
		};
	}).sort((a, b) => a.parameter.localeCompare(b.parameter, 'nl', { numeric: true }));
}

export function selectedModbusRegisters(options, codes) {
	return codes.map(code => {
		const matches = options.filter(option => option.parameter === code && option.readable);
		if (matches.length !== 1) throw new Error('Selectie bevat onbekende of niet uitleesbare parameters.');
		return matches[0];
	});
}

export function modbusTestError(error) {
 if (error?.code === 'GATEWAY_BLOCKED') return 'Gateway geblokkeerd: actieve opdracht of onzekere be?indiging. Controle door technisch beheer vereist.';
	if (['REGISTER_CHANGED', 'WRITE_REJECTED', 'WRITE_UNCONFIRMED'].includes(error.code)) return error.message;
	if (Number.isInteger(error.modbusCode)) return `Modbus-exception ${error.modbusCode}: de warmtepomp weigert deze aanvraag.`;
	if (error.code === 'ETIMEDOUT' || /timed?\s*out|timeout/i.test(error.message ?? '')) return 'Geen antwoord binnen de ingestelde timeout.';
	if (error.code === 'INVALID_RESPONSE') return 'De warmtepomp gaf geen geldige registerwaarde terug.';
	return 'Verbinding met de warmtepomp mislukt of verbroken. Controleer de gateway en het lokale netwerk.';
}
