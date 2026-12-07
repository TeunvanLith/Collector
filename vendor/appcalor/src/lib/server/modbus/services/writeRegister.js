import { guardedIo } from '../client/gateway-guard.js';
import { readRegister } from './readRegister.js';

export async function writeRegister(client, register, value, expectedValue) {
	if (register?.writable !== true || register.writeFunctionCode !== 6 ||
		![value, expectedValue].every(number => Number.isInteger(number) && number >= 0 && number <= 65535)) {
		throw Object.assign(new Error('Verwacht een schrijfbaar FC06-register en gehele ruwe waarden van 0 t/m 65535.'), { code: 'INVALID_WRITE' });
	}
	const previousValue = await readRegister(client, register);
	if (previousValue !== expectedValue) {
		throw Object.assign(new Error('De waarde is intussen veranderd. Lees de parameter opnieuw uit.'), { code: 'REGISTER_CHANGED' });
	}
	let response;
	try {
		response = await guardedIo(client, async () => {
 const result = await client.writeRegister(register.address, value);
 if (result?.address !== register.address || result?.value !== value) throw Object.assign(new Error('Onzekere schrijfbevestiging.'), { code: 'WRITE_UNCONFIRMED' });
 return result;
 });
	} catch (cause) {
		throw Object.assign(new Error(Number.isInteger(cause.modbusCode)
			? `De warmtepomp heeft de schrijfopdracht geweigerd (Modbus-exception ${cause.modbusCode}).`
			: 'Geen schrijfbevestiging ontvangen. De waarde kan wel gewijzigd zijn; lees eerst opnieuw uit.'), {
			code: Number.isInteger(cause.modbusCode) ? 'WRITE_REJECTED' : 'WRITE_UNCONFIRMED', cause
		});
	}
	if (response?.address !== register.address || response?.value !== value) {
		throw Object.assign(new Error('Onverwachte schrijfbevestiging. De waarde kan gewijzigd zijn; lees eerst opnieuw uit.'), { code: 'WRITE_UNCONFIRMED' });
	}
	let actualValue;
	try { actualValue = await readRegister(client, register); }
	catch (cause) {
		throw Object.assign(new Error('Schrijven is bevestigd, maar teruglezen is mislukt. Controleer de actuele waarde voor een nieuwe wijziging.'), { code: 'WRITE_UNCONFIRMED', cause });
	}
	return { previousValue, requestedValue: value, actualValue, verified: actualValue === value };
}
