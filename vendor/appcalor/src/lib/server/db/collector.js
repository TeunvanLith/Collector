import { databaseEnvironment } from './runtime-env.js';
import { connectToDatabase } from './mongo.js';
import { connectToSemsDatabase } from './sems/mongo.js';

// Shared by collector AND web readers/writers/locks. An isolated data database
// uses the SEMS credentials; connection failure must never fall back to app data.
export async function connectToCollectorDatabase() {
 const name = databaseEnvironment.DB_NAME_COLLECTOR?.trim();
 if (!name) return connectToDatabase();
 if (name !== (databaseEnvironment.DB_NAME_SEMS?.trim() || 'sems_test')) throw new Error('Collector and SEMS data databases must match.');
 return connectToSemsDatabase();
}
