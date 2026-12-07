import { resolve } from 'node:path';
import { startServer, parsePort } from './server.js';
// No real collection without explicit local configuration. Never load AppCalor's .env.
const required = ['MONGODB_URI','DB_NAME','MONGODB_URI_SEMS','DB_NAME_SEMS','COLLECTOR_PROJECT_IDS'];
const missing = required.filter(key => !process.env[key]?.trim());
if (missing.length) {
 console.error('Ontbrekende configuratie: ' + missing.join(', ') + '. Vul .env.collector in. Voor een veilige UI-preview: npm run demo.');
 process.exitCode = 1;
} else {
 let server;
 try {
  server = await startServer({ directory: resolve(process.env.COLLECTOR_BUFFER_DIR || '.collector-buffer'), port: parsePort(process.env.COLLECTOR_UI_PORT) });
  console.log('Collectorstatus: http://127.0.0.1:' + server.address().port);
  process.argv[2] = 'run';
  await import('../vendor/appcalor/scripts/collector.mjs');
  // The upstream CLI exits after graceful shutdown; close UI if startup fails before that.
  await new Promise(resolve => server.close(resolve));
 } catch {
  console.error('Collector kon niet starten; controleer configuratie, statuspoort en lokale buffer.');
  server?.close(); process.exitCode = 1;
 }
}

