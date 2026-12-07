import { guardConnection, unguardConnection } from './gateway-guard.js';
import ModbusRTU from 'modbus-serial';
import { createInitialMessageFilter } from './initialMessage.js';

export function createModbusClient() {
	return new ModbusRTU();
}

export async function openConnection(client, config, { guard = guardConnection } = {}) {
	await guard(client, config);
	client.setTimeout(config.timeout);
	const options = { port: config.port, timeout: config.timeout };
	if (config.transport === 'tcp') {
		if (config.deviceId) {
			const filter = createInitialMessageFilter(config.deviceId);
			// Via de ondersteunde socketOpts/onread-optie; geen private libraryvelden
			// of eigen Modbus-parser. Node levert bij onread niet zelf data-events.
			options.socketOpts = {
				onread: {
					buffer: Buffer.alloc(4096),
					callback(bytes, buffer) {
						const data = filter(Buffer.from(buffer.subarray(0, bytes)));
						if (data.length) this.emit('data', data);
					}
				}
			};
		}
		await client.connectTCP(config.host, options);
	} else if (config.transport === 'rtu-over-tcp') {
		// connectTelnet verstuurt RTU + CRC; connectTcpRTUBuffered gebruikt een MBAP-header.
		await client.connectTelnet(config.host, options);
	} else {
		throw new Error('Onbekend Modbus-transport.');
	}
	client.setID(config.slaveId);
}

export async function closeConnection(client) {
	// De publieke destroy-API sluit de socket en annuleert eventuele transacties,
	// ook na een mislukte connect/timeout. Wacht niet op een FIN van de gateway.
	let closed = false;
 try { await new Promise(resolve => client.destroy(resolve)); closed = true; }
 catch { console.warn(JSON.stringify({ event: 'gateway_socket_close_unconfirmed' })); }
 return unguardConnection(client, closed);
}
