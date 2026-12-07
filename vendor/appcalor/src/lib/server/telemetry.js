import { isIP } from 'node:net';
import { z } from 'zod';

export const incomingCodeSchema = z.string().min(1).max(120).refine(value => [...value].every(char => char.codePointAt(0) >= 32 && char.codePointAt(0) !== 127));
export const telemetryBatchSchema = z.array(z.object({
	TS: z.string().regex(/^\d{1,11}$/).refine(value => Number(value) > 0 && Number(value) <= 253402300799),
	D: z.string().max(40),
	IP: z.string().refine(value => isIP(value) === 4),
	Name: z.string().max(120).regex(/^[1-9]\d{3}[A-Za-z]{2}-[1-9]\d{0,5}[A-Za-z0-9]*-[A-Za-z][A-Za-z0-9]*$/),
	reg: incomingCodeSchema,
	data: z.tuple([z.union([z.number().finite(), z.boolean(), z.string().max(240), z.null()])])
}).strict()).min(1).max(100);

export const projectSourceSchema = z.object({
	projectId: z.string().min(1).max(120),
	ipPrefix: z.string().refine(value => isIP(`${value}.0`) === 4),
	namePrefix: z.string().regex(/^[1-9]\d{3}[A-Z]{2}$/)
}).strict();

export function telemetryIdentity(row) {
	const [namePrefix, house, productSlug] = row.Name.toLowerCase().split('-');
	const ipPrefix = row.IP.split('.').slice(0, 3).join('.');
	return { sourceKey: `${ipPrefix}|${namePrefix.toUpperCase()}`, ipPrefix, namePrefix: namePrefix.toUpperCase(), house: house.toUpperCase(), productSlug, installation: `${namePrefix}${house}`.toUpperCase() };
}

export function normalizeTelemetry(row) {
	const identity = telemetryIdentity(row);
	const device = row.Name.toUpperCase();
	return { ...identity, device, ip: row.IP, code: row.reg, value: row.data[0], timestamp: new Date(Number(row.TS) * 1000),
		id: JSON.stringify([identity.sourceKey, device, row.reg]) };
}

// Keep raw values; the library's scale is applied exactly once at display time.
export function telemetryCatalogItem(row) {
	const settings = row.definition?.settings;
	const key = row.definition?.key ?? '';
	let value = row.value;
	if (settings?.dataType === 'number') value = typeof value === 'number' ? value : typeof value === 'string' && value.trim() && Number.isFinite(Number(value)) ? Number(value) : null;
	if (settings?.dataType === 'boolean') value = [true, 1, '1', 'true'].includes(value) ? true : [false, 0, '0', 'false'].includes(value) ? false : null;
	return { id: row.id, key: row.id, device: row.device, ip: row.ip, house: row.house, sourceKey: row.sourceKey,
		productSlug: row.productSlug, installation: row.installation, code: row.code, timestamp: row.timestamp,
		receivedAt: row.receivedAt, value, rawValue: row.value, definitionKey: key, parameter: key.split(':')[1] ?? '',
		label: settings?.label ?? row.code, dataType: settings?.dataType ?? typeof row.value, unit: settings?.unit ?? '',
		scale: settings?.scale ?? 1, decimals: settings?.decimals ?? null, valueLabels: settings?.valueLabels ?? {},
		access: settings?.access ?? 'read', valueColors: settings?.valueColors ?? {},
		group: settings?.group ?? '', linked: Boolean(key), reason: key ? '' : 'Ontvangen code heeft geen bibliotheekparameter.' };
}

export async function readTelemetryJson(request, maxBytes = 65536) {
	if (Number(request.headers.get('content-length')) > maxBytes) throw Object.assign(new Error('Verzoek te groot'), { status: 413 });
	const reader = request.body?.getReader();
	if (!reader) throw Object.assign(new Error('Geen JSON ontvangen'), { status: 400 });
	const chunks = []; let length = 0;
	while (length <= maxBytes) {
		const { done, value } = await reader.read();
		if (done) break;
		length += value.byteLength;
		if (length > maxBytes) { await reader.cancel(); throw Object.assign(new Error('Verzoek te groot'), { status: 413 }); }
		chunks.push(Buffer.from(value));
	}
	try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
	catch { throw Object.assign(new Error('Ongeldige JSON'), { status: 400 }); }
}
