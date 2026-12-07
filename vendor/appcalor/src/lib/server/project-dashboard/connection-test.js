import { Socket, isIP } from 'node:net';
import { z } from 'zod';

export const connectionTestSchema = z
	.object({
		host: z
			.string()
			.max(45)
			.refine((value) => isIP(value) !== 0),
		port: z.number().int().min(1).max(65535),
		protocol: z.enum(['modbus-tcp', 'modbus-rtu'])
	})
	.strict();

// Only server-controlled exact destinations; no DNS, ranges or client-provided allowlists.
export function isAllowedTestTarget(target, env) {
	const targets = [{ host: env.MODBUS_HOST, port: Number(env.MODBUS_PORT || 502) }];
	try {
		const extra = JSON.parse(env.PROJECT_DASHBOARD_TEST_TARGETS || '[]');
		if (Array.isArray(extra) && extra.length <= 50) targets.push(...extra);
	} catch {
		/* Invalid configuration never grants access. */
	}
	return targets.some(
		(item) =>
			item &&
			typeof item.host === 'string' &&
			isIP(item.host) !== 0 &&
			item.host === target.host &&
			item.port === target.port
	);
}

export function testTcpConnection(
	{ host, port },
	{ createSocket = () => new Socket(), timeoutMs = 3000 } = {}
) {
	return new Promise((resolve) => {
		const started = performance.now();
		const socket = createSocket();
		let finished = false;
		const finish = (status) => {
			if (finished) return;
			finished = true;
			clearTimeout(timer);
			socket.destroy();
			resolve({ status, elapsedMs: Math.round(performance.now() - started) });
		};
		const timer = setTimeout(() => finish('timeout'), timeoutMs);
		socket.once('connect', () => finish('reachable'));
		socket.once('error', (failure) =>
			finish(
				failure.code === 'ECONNREFUSED'
					? 'refused'
					: failure.code === 'ETIMEDOUT'
						? 'timeout'
						: 'unreachable'
			)
		);
		socket.once('close', () => finish('unreachable'));
		try {
			socket.connect({ host, port });
		} catch {
			finish('unreachable');
		}
	});
}
