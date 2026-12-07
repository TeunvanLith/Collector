import { readRegisters } from './readRegisters.js';

export async function readRegister(client, register) {
	const [value] = await readRegisters(client, [register]);
	return value;
}
