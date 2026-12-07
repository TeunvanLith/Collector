// Alleen het exacte Device ID aan het begin verwijderen. TCP kan dit bericht
// opsplitsen of samen met het eerste Modbus-antwoord aanleveren.
export function createInitialMessageFilter(deviceId) {
	const expected = Buffer.from(deviceId, 'hex');
	let pending = Buffer.alloc(0);
	let checked = false;
	return chunk => {
		if (checked) return chunk;
		pending = Buffer.concat([pending, chunk]);
		const length = Math.min(pending.length, expected.length);
		if (!pending.subarray(0, length).equals(expected.subarray(0, length))) {
			checked = true;
		} else if (pending.length < expected.length) {
			return Buffer.alloc(0);
		} else {
			checked = true;
			pending = pending.subarray(expected.length);
		}
		const data = pending;
		pending = Buffer.alloc(0);
		return data;
	};
}
