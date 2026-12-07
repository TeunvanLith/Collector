export class GatewayQueueError extends Error {
	constructor(code, status, message) {
		super(message);
		this.name = 'GatewayQueueError';
		this.code = code;
		this.status = status;
	}
}

const expired = () => new GatewayQueueError('QUEUE_EXPIRED', 504, 'De aanvraag is verlopen in de wachtrij; er is geen nieuwe machineopdracht gestart.');
const aborted = () => new GatewayQueueError('QUEUE_ABORTED', 499, 'De aanvraag is afgebroken. Een al gestarte machinehandeling wordt nog veilig afgerond.');
const full = () => new GatewayQueueError('QUEUE_FULL', 503, 'De wachtrij voor deze gateway is vol. Probeer het later opnieuw.');

// One process owns these queues. Multiple server instances require a shared gateway
// owner/coordinator; an in-memory queue is not a distributed lock.
export function createGatewayRequestManager({ maxPending = 20, maxWaitMs = 10000, maxGateways = 64, maxSubscribers = 20 } = {}) {
	const gateways = new Map();
	function cleanup(key, state) {
		if (!state.active && !state.pending.length && gateways.get(key) === state) gateways.delete(key);
	}
	function timing(task, waiter, state) {
		return {
			state,
			waitMs: Math.max(0, (task.startedAt === null ? Date.now() : Math.max(waiter.at, task.startedAt)) - waiter.at),
			executionMs: task.startedAt === null ? 0 : Math.max(0, Date.now() - task.startedAt),
			shared: task.joined > 1
		};
	}
	function settle(task, waiter, state, value, failure) {
		clearTimeout(waiter.timer);
		waiter.signal?.removeEventListener('abort', waiter.abort);
		task.waiters.delete(waiter);
		try { waiter.onTiming?.(timing(task, waiter, state)); } catch { /* Diagnostics must not change device execution. */ }
		if (failure) waiter.reject(failure);
		else waiter.resolve(value);
	}
	function drain(key, state) {
		if (state.active) return;
		let task;
		while ((task = state.pending.shift())) {
			// Check deadlines again: a busy event loop can delay timer callbacks.
			for (const waiter of task.waiters) {
				if (waiter.signal?.aborted) settle(task, waiter, 'aborted', null, aborted());
				else if (waiter.deadline <= Date.now()) settle(task, waiter, 'expired', null, expired());
			}
			if (task.waiters.size) break;
		}
		if (!task) { cleanup(key, state); return; }
		state.active = task;
		task.startedAt = Date.now();
		for (const waiter of task.waiters) clearTimeout(waiter.timer);
		// Keep ownership until the operation's finally block has closed its socket.
		// In particular, never release a running write just because its HTTP caller left.
		void (async () => {
			try {
				const value = await task.execute({ queued: task.queued });
				for (const waiter of task.waiters)
					settle(task, waiter, waiter.aborted ? 'aborted' : 'completed', value, waiter.aborted ? aborted() : undefined);
			} catch (failure) {
				for (const waiter of task.waiters)
					settle(task, waiter, waiter.aborted ? 'aborted' : 'failed', null, waiter.aborted ? aborted() : failure);
			} finally {
				state.active = null;
				drain(key, state);
			}
		})();
	}
	return {
		run({ host, port, kind = 'read', dedupeKey = '', signal, onTiming }, execute) {
			const reject = (failure) => {
				try { onTiming?.({ state: failure.code === 'QUEUE_FULL' ? 'full' : 'aborted', waitMs: 0, executionMs: 0, shared: false }); }
				catch { /* Diagnostics must not change admission. */ }
				return Promise.reject(failure);
			};
			if (signal?.aborted) return reject(aborted());
			const key = JSON.stringify([host.trim().toLowerCase(), Number(port)]);
			let state = gateways.get(key);
			if (!state) {
				if (gateways.size >= maxGateways) return reject(full());
				state = { active: null, pending: [], epoch: 0 };
				gateways.set(key, state);
			}
			// A queued write is a barrier: later readers must not reuse a pre-write read.
			let task = kind === 'read' && dedupeKey
				? [state.active, ...state.pending].find((item) => item?.kind === 'read' && item.epoch === state.epoch && item.dedupeKey === dedupeKey && item.waiters.size)
				: null;
			if (task && task.waiters.size >= maxSubscribers) return reject(full());
			if (!task) {
				if (state.pending.length >= maxPending) return reject(full());
				if (kind === 'write') state.epoch++;
				task = { kind, dedupeKey, epoch: state.epoch, execute, waiters: new Set(), joined: 0,
					startedAt: null, queued: Boolean(state.active || state.pending.length) };
				state.pending.push(task);
			}
			return new Promise((resolve, reject) => {
				const waiter = { resolve, reject, signal, onTiming, at: Date.now(), deadline: Date.now() + maxWaitMs };
				task.waiters.add(waiter);
				task.joined++;
				const remove = (reason, failure) => {
					if (!task.waiters.has(waiter)) return;
					// Keep the HTTP handler awaiting active I/O, including write readback and
					// socket cleanup. Returning early could suspend a serverless invocation.
					if (task === state.active && reason === 'aborted') { waiter.aborted = true; return; }
					settle(task, waiter, reason, null, failure);
					if (!task.waiters.size && task !== state.active) {
						state.pending = state.pending.filter((item) => item !== task);
						cleanup(key, state);
					}
				};
				waiter.abort = () => remove('aborted', aborted());
				signal?.addEventListener('abort', waiter.abort, { once: true });
				if (task.startedAt === null) waiter.timer = setTimeout(() => remove('expired', expired()), maxWaitMs);
				if (signal?.aborted) waiter.abort();
				drain(key, state);
			});
		}
	};
}

export const gatewayRequests = createGatewayRequestManager();
