export { getConnectionConfig } from './config/connection.js';
export { createModbusClient, openConnection, closeConnection } from './client/modbusClient.js';
export { readRegister } from './services/readRegister.js';
export { readRegisters, MAX_READ_REGISTERS } from './services/readRegisters.js';
export { writeRegister } from './services/writeRegister.js';
export { progh6Registers } from './registers/progh6.js';
