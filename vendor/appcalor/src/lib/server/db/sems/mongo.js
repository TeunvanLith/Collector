import { MongoClient } from 'mongodb';
import { databaseEnvironment as env } from '../runtime-env.js';
import { semsFailureDetails } from './errors.js';

let connection;
let pending;
let retryAfter = 0;
let lastDiagnostic;

// Separate client/pool: never fall back to the application's MongoDB connection.
export async function connectToSemsDatabase() {
	if (connection) return connection;
	if (!env.MONGODB_URI_SEMS?.trim()) throw Object.assign(new Error('MONGODB_URI_SEMS ontbreekt.'), { code: 'SEMS_URI_MISSING' });
	if (Date.now() < retryAfter) throw Object.assign(new Error('SEMS-database tijdelijk niet beschikbaar.'), { semsDiagnostic: lastDiagnostic });
	pending ??= Promise.resolve().then(async () => {
		let client;
		try {
			client = new MongoClient(env.MONGODB_URI_SEMS, {
				serverSelectionTimeoutMS: 8000,
				connectTimeoutMS: 8000
			});
			await client.connect();
			// Explicit test database, independent of DB_NAME and the URI's default database.
			const db = client.db(env.DB_NAME_SEMS?.trim() || 'sems_test');
			connection = { client, db };
			return connection;
		} catch (failure) {
			retryAfter = Date.now() + 15000;
			lastDiagnostic = semsFailureDetails(failure, 'connect');
			try { await client?.close(); } catch { /* Preserve the sanitized connection error. */ }
			throw Object.assign(new Error('Verbinding met de SEMS-database mislukt.'), { semsDiagnostic: lastDiagnostic });
		}
	}).finally(() => { pending = undefined; });
	return pending;
}
