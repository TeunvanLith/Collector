function error(status, message) { throw Object.assign(new Error(message), { status, body: { message } }); }
import { createHash } from 'node:crypto';
import {
	createModbusClient,
	openConnection,
	closeConnection,
	readRegisters,
	writeRegister,
	MAX_READ_REGISTERS
} from '../modbus/index.js';
import { modbusTestError } from '../modbusTest.js';
import { isAllowedTestTarget } from './connection-test.js';
import { consumeRateLimit } from '../rateLimit.js';
import { gatewayRequests, GatewayQueueError } from '../modbus/requestManager.js';

export async function writeLiveModbusValue(connection, machine, item, value, expectedValue, env, trace = null, options = {}) {
	if (!isAllowedTestTarget(connection, env)) error(403, 'Deze gateway is niet vrijgegeven.');
	try {
		return await gatewayRequests.run({ ...connection, kind: 'write', signal: options.signal,
			onTiming: (timing) => trace?.setQueue(timing) }, async ({ queued }) => {
			if (queued) await options.revalidate?.();
			return executeLiveModbusWrite(connection, machine, item, value, expectedValue, env, trace);
		});
	} catch (failure) {
		if (failure instanceof GatewayQueueError) error(failure.status, failure.message);
		throw failure;
	}
}

async function executeLiveModbusWrite(connection, machine, item, value, expectedValue, env, trace) {
	if (!isAllowedTestTarget(connection, env)) error(403, 'Deze gateway is niet vrijgegeven.');
	if (!/^P\d{1,5}$/.test(item?.key ?? '') || item.modbusWritable !== true ||
		item.access !== 'readwrite' || !/^\d{1,5}$/.test(String(item.register ?? '').trim()) ||
		Number(item.register) > 65535)
		error(403, 'Deze parameter is niet vrijgegeven voor schrijven.');
	if (![value, expectedValue].every((number) => Number.isInteger(number) && number >= 0 && number <= 65535))
		error(400, 'Ongeldige registerwaarde.');
	const gateway = `${connection.host}:${connection.port}`;
	if (!consumeRateLimit(`project-dashboard-write:${gateway}`, { limit: 5, windowMs: 60000 }).allowed)
		error(429, 'Maximaal 5 schrijfopdrachten per minuut.');
	let client;
	try {
		client = createModbusClient();
		trace?.attach(client, machine, connection);
		await openConnection(client, {
			host: connection.host, port: connection.port, slaveId: machine.slaveId, timeout: 1500,
			transport: connection.settings.protocol === 'modbus-tcp' ? 'tcp' : 'rtu-over-tcp',
			deviceId: connection.host === env.MODBUS_HOST && connection.port === Number(env.MODBUS_PORT || 502)
				? env.MODBUS_DEVICE_ID || '' : ''
		});
		return await writeRegister(client, {
			address: Number(item.register), functionCode: 3, readable: true, writable: true, writeFunctionCode: 6
		}, value, expectedValue);
	} catch (failure) {
		error(failure.code === 'REGISTER_CHANGED' ? 409 : 502, modbusTestError(failure));
	} finally {
		if (client) await closeConnection(client);
	}
}

export function liveValuesSignature(connection, machine, catalog) {
	return createHash('sha256')
		.update(
			JSON.stringify({
				connection,
				slaveId: machine.slaveId,
				productSlug: machine.productSlug,
				registers: catalog.map(({ key, register }) => [key, register])
			})
		)
		.digest('hex');
}

// Read only the parameters selected by the saved dashboard or standard overview.
// No writes to devices or background collector.
export async function readLiveModbusValues(connection, machine, catalog, keys, env, trace = null, options = {}) {
	if (!isAllowedTestTarget(connection, env)) error(403, 'Deze gateway is nog niet vrijgegeven voor uitlezen op de server.');
	const dedupeKey = createHash('sha256').update(JSON.stringify([
		options.scope ?? '', connection, machine, catalog, keys, Boolean(trace),
		env.MODBUS_HOST, env.MODBUS_PORT, env.MODBUS_DEVICE_ID
	])).digest('hex');
	try {
		const outcome = await gatewayRequests.run({ ...connection, dedupeKey, signal: options.signal,
			onTiming: (timing) => trace?.setQueue(timing) }, async ({ queued }) => {
			if (queued) await options.revalidate?.();
			const result = await executeLiveModbusRead(connection, machine, catalog, keys, env, trace);
			return { result, diagnostics: trace?.snapshot() };
		});
		if (trace) trace.adopt(outcome.diagnostics);
		return structuredClone(outcome.result);
	} catch (failure) {
		if (failure instanceof GatewayQueueError) error(failure.status, failure.message);
		throw failure;
	}
}

async function executeLiveModbusRead(connection, machine, catalog, keys, env, trace) {
	if (!isAllowedTestTarget(connection, env))
		error(403, 'Deze gateway is nog niet vrijgegeven voor uitlezen op de server.');
	if (!keys.length) return { readings: [], warnings: [] };
	const registers = [];
	const warnings = [];
	const catalogByKey = new Map(catalog.map((item) => [item.key, item]));
	for (const key of new Set(keys)) {
		const item = catalogByKey.get(key);
		const address = typeof item?.register === 'string' || typeof item?.register === 'number'
			? String(item.register).trim() : '';
		const match = address.match(/^(\d{1,5})(?:-(\d{1,2}))?$/);
		const bit = match?.[2] === undefined ? null : Number(match[2]);
		if (!match || Number(match[1]) > 65535 || (bit !== null && bit > 15) || item?.access === 'write') {
			warnings.push(`${key}: geen ondersteund leesregister in het machineprofiel.`);
			continue;
		}
		registers.push({ key, address: Number(match[1]), bit, functionCode: 3, readable: true });
	}
	if (!registers.length) return { readings: [], warnings };
	// Read each selected address once; never include unselected gaps in a request.
	const addresses = new Map(registers.map((register) => [register.address, register]));
	const batches = [];
	for (const register of [...addresses.values()].sort((a, b) => a.address - b.address)) {
		const batch = batches.at(-1);
		if (batch && batch.length < MAX_READ_REGISTERS && batch.at(-1).address + 1 === register.address)
			batch.push(register);
		else batches.push([register]);
	}
	const gateway = `${connection.host}:${connection.port}`;
	if (
		!consumeRateLimit(`project-dashboard-live:${gateway}`, { limit: 60, windowMs: 60000 }).allowed
	)
		error(429, 'De gateway is te vaak opgevraagd. Wacht een minuut.');
	let client;
	const valuesByAddress = new Map();
	const started = Date.now();
	try {
		client = createModbusClient();
		trace?.attach(client, machine, connection);
		await openConnection(client, {
			host: connection.host,
			port: connection.port,
			slaveId: machine.slaveId,
			timeout: 1500,
			transport: connection.settings.protocol === 'modbus-tcp' ? 'tcp' : 'rtu-over-tcp',
			deviceId:
				connection.host === env.MODBUS_HOST && connection.port === Number(env.MODBUS_PORT || 502)
					? env.MODBUS_DEVICE_ID || ''
					: ''
		});
		for (let index = 0; index < batches.length; index++) {
			if (Date.now() - started >= 5000) {
				warnings.push('De uitleeslimiet is bereikt; niet alle parameters zijn opgehaald.');
				break;
			}
			const batch = batches[index];
			try {
				const values = await readRegisters(client, batch);
				const timestamp = new Date().toISOString();
				batch.forEach((register, offset) => {
					valuesByAddress.set(register.address, { value: values[offset], timestamp });
				});
			} catch (failure) {
				// Some devices accept only smaller reads. Retry a rejected batch individually,
				// within the same time budget; transport failures must stop immediately.
				if (batch.length > 1 && Number.isInteger(failure.modbusCode)) {
					batches.splice(index + 1, 0, ...batch.map((register) => [register]));
					continue;
				}
				const failedAddresses = new Set(batch.map((register) => register.address));
				for (const register of registers.filter((item) => failedAddresses.has(item.address)))
					warnings.push(`${register.key}: ${modbusTestError(failure)}`);
				if (!Number.isInteger(failure.modbusCode)) break;
			}
		}
	} catch (failure) {
		warnings.push(modbusTestError(failure));
	} finally {
		if (client) {
   const cleanup = await closeConnection(client);
   if (cleanup?.blocked) warnings.push('Gateway blijft geblokkeerd: be?indiging of vrijgave kon niet veilig worden bevestigd. Technisch beheer moet dit controleren.');
  }
	}
	const readings = registers
		.filter((register) => valuesByAddress.has(register.address))
		.map((register) => {
			const { value, timestamp } = valuesByAddress.get(register.address);
			// A register-bit mapping uses zero-based bits in the raw 16-bit word.
			// Full-register consumers retain the original value from the same read.
			return { key: register.key, value: register.bit === null ? value : (value >>> register.bit) & 1, timestamp };
		});
	return { readings, warnings };
}
