import { guardedIo } from '../client/gateway-guard.js';
export const MAX_READ_REGISTERS = 125;

export async function readRegisters(client, registers) {
	// FC03 ondersteunt maximaal 125 opeenvolgende registers per transactie.
	if (!Array.isArray(registers) || registers.length < 1 || registers.length > MAX_READ_REGISTERS ||
		registers.some((register, index) => !register || register.functionCode !== 3 ||
			register.readable !== true || !Number.isInteger(register.address) ||
			register.address < 0 || register.address > 65535 ||
			register.address !== registers[0]?.address + index)) {
		throw Object.assign(new Error('Verwacht 1 t/m 125 opeenvolgende leesbare FC03-registers met adres 0 t/m 65535.'), {
			code: 'INVALID_REGISTER'
		});
	}
	// Rechtstreekse SSCOM-adressen, geen -1-correctie of datatransformatie.
	return guardedIo(client, async () => {
	const response = await client.readHoldingRegisters(registers[0].address, registers.length);
	if (!Array.isArray(response?.data) || response.data.length !== registers.length ||
		response.data.some(value => !Number.isInteger(value) || value < 0 || value > 65535)) {
		throw Object.assign(new Error('Geen geldige ruwe registerwaarden ontvangen.'), { code: 'INVALID_RESPONSE' });
	}
	return response.data;
 });
}
