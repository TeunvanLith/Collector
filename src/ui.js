import { resolve } from 'node:path';
import { startServer, parsePort } from './server.js';
try {
 if (process.argv.slice(2).some(arg => arg !== '--demo')) throw new Error('Gebruik npm run ui of npm run demo.');
 const demo = process.argv.includes('--demo');
 const server = await startServer({ directory: resolve(process.env.COLLECTOR_BUFFER_DIR || '.collector-buffer'), port: parsePort(process.env.COLLECTOR_UI_PORT), demo });
 console.log((demo ? 'DEMO (geen database of machines)' : 'Alleen status-UI (start geen collector)') + ' - http://127.0.0.1:' + server.address().port);
 for (const signal of ['SIGINT','SIGTERM']) process.on(signal, () => server.close());
} catch (error) { console.error(error.code === 'EADDRINUSE' ? 'Statuspoort is al in gebruik.' : 'Status-UI kon niet starten; controleer opdracht en poort.'); process.exitCode = 1; }

