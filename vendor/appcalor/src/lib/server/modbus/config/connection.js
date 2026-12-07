function integerSetting(env, name, fallback, min, max) {
	const value = env[name] ?? String(fallback);
	const number = Number(value);
	if (!/^\d+$/.test(value) || !Number.isSafeInteger(number) || number < min || number > max) {
		throw new Error(`${name} moet een geheel getal tussen ${min} en ${max} zijn.`);
	}
	return number;
}

export function getConnectionConfig(env = process.env) {
	const host = env.MODBUS_HOST ?? '192.168.1.254';
	const transport = env.MODBUS_TRANSPORT ?? 'tcp';
	const deviceId = env.MODBUS_DEVICE_ID ?? '';
	if (typeof host !== 'string' || !host.trim() || host.length > 253 || /[\s/\\]/.test(host)) {
		throw new Error('MODBUS_HOST moet een IP-adres of hostnaam zijn, zonder protocol of pad.');
	}
	if (!['rtu-over-tcp', 'tcp'].includes(transport)) {
		throw new Error('MODBUS_TRANSPORT moet rtu-over-tcp of tcp zijn.');
	}
	if (typeof deviceId !== 'string' || (deviceId !== '' && !/^[a-fA-F0-9]{12}$/.test(deviceId))) {
		throw new Error('MODBUS_DEVICE_ID moet leeg zijn of 12 hextekens bevatten (zonder spaties).');
	}
	return {
		host,
		port: integerSetting(env, 'MODBUS_PORT', 502, 1, 65535),
		slaveId: integerSetting(env, 'MODBUS_SLAVE_ID', 1, 1, 247),
		timeout: integerSetting(env, 'MODBUS_TIMEOUT', 3000, 1, 2147483647),
		transport,
		deviceId
	};
}
