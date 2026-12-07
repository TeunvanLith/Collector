import { MongoClient } from 'mongodb';
import { archiveSemsHistory } from '../src/lib/server/repos/sems/archive.repo.js';
import { semsFailureDetails } from '../src/lib/server/db/sems/errors.js';

// Run with Node 22: node --env-file=.env scripts/archive-sems.mjs [--apply] [--limit=100]
// No scheduled work is created; default is a read-only preview of one bounded batch.
const args = process.argv.slice(2);
const limitArg = args.find(arg => arg.startsWith('--limit='));
if (args.some(arg => arg !== '--apply' && arg !== '--bundled' && !/^--limit=\d+$/.test(arg))) throw new Error('Gebruik --apply en/of --limit=100.');
const limit = limitArg ? Number(limitArg.slice(8)) : 100;
if (!Number.isInteger(limit) || limit < 1 || limit > 1000) throw new Error('Limit moet 1 t/m 1000 zijn.');
if (!process.env.MONGODB_URI_SEMS) throw new Error('MONGODB_URI_SEMS ontbreekt.');
let client;
try {
	client = new MongoClient(process.env.MONGODB_URI_SEMS, { serverSelectionTimeoutMS: 8000, connectTimeoutMS: 8000 });
	await client.connect();
	const result = await archiveSemsHistory({ collectionName: args.includes('--bundled') ? 'project_dashboard_samples' : 'project_dashboard_history', db: client.db(process.env.DB_NAME_SEMS || 'sems_test'), client, limit, apply: args.includes('--apply') });
	console.log(JSON.stringify(result, null, 2));
 if (args.includes('--bundled')) console.log(JSON.stringify(await archiveSemsHistory({ db: client.db(process.env.DB_NAME_SEMS || 'sems_test'), client, limit, apply: args.includes('--apply'), collectionName: 'project_dashboard_periods' }),null,2));
} catch (error) {
	const diagnostic = semsFailureDetails(error, 'archive');
	console.error('SEMS-archivering mislukt', diagnostic.code, diagnostic.driverType, diagnostic.driverCode ?? '');
	process.exitCode = 1;
} finally { await client?.close(); }
