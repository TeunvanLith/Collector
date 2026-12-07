import dns from 'node:dns';
import { setServers } from 'node:dns/promises';
import { resolve, join } from 'node:path';
import { readFile } from 'node:fs/promises';
process.env.APPCALOR_COLLECTOR = '1';
// Optional local DNS override, matching the existing dev server when needed.
if (process.env.COLLECTOR_DNS_SERVERS) {
 const servers = process.env.COLLECTOR_DNS_SERVERS.split(',').map(s=>s.trim()).filter(Boolean);
 dns.setServers(servers); setServers(servers);
}
const directory = resolve(process.env.COLLECTOR_BUFFER_DIR || '.collector-buffer');
const command = process.argv[2] ?? 'run';
try {
if (command === 'status') {
 const status = JSON.parse(await readFile(join(directory,'status.json'),'utf8'));
 if (Date.now() - new Date(status.heartbeatAt) > 60000) status.status = 'unreachable';
 console.log(JSON.stringify(status,null,2));
} else if (command === 'locks' || command === 'recover') {
 const { connectToCollectorDatabase } = await import('../src/lib/server/db/collector.js');
 const { db, client } = await connectToCollectorDatabase();
 try {
  if (command === 'locks') console.log(JSON.stringify(await db.collection('collector_gateway_locks').find({}).limit(100).toArray(),null,2));
  else {
   // Secrets/DB credentials are required locally; no public recovery endpoint.
   const args = Object.fromEntries(process.argv.slice(3).map(arg => { const i=arg.indexOf('='); return i<0?[arg,true]:[arg.slice(0,i),arg.slice(i+1)]; }));
   const { recoverGateway } = await import('../src/lib/server/repos/gateway-lock.repo.js');
   await recoverGateway(db,{ id: args['--id'], token: args['--token'], evidence: args['--evidence'], ownerStopped: args['--owner-stopped'] === true, gatewayIdle: args['--gateway-idle'] === true });
   console.log('Gateway vrijgegeven; bewijs vastgelegd in herstelregistratie.');
  }
 } finally { await client.close(); }
} else if (command === 'run' || command === 'once') {
 for (const name of ['MONGODB_URI','DB_NAME','COLLECTOR_PROJECT_IDS']) if (!process.env[name]?.trim()) throw new Error(name+' ontbreekt; configureer .env.collector.');
 const { DurableBuffer } = await import('../src/lib/server/collector/buffer.js');
 const { Collector } = await import('../src/lib/server/collector/runner.js');
 const buffer = new DurableBuffer(directory);
 await buffer.init();
 const collector = new Collector(buffer);
 for (const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>collector.stop());
 let code = 0;
 try { await collector.run({ once: command === 'once' }); }
 catch (failure) { collector.log('fatal', { category: failure.code ?? failure.name }); code=1; }
 finally {
  collector.stop();
  await collector.report().catch(()=>{});
  await buffer.close();
 }
 // Mongo pools otherwise keep a one-shot or stopped standalone process alive.
 process.exit(code);
} else throw new Error('Gebruik: collector.mjs run|once|status|locks|recover');

} catch (failure) {
 console.error(JSON.stringify({event:'collector_command_failed',command,category:failure.code??failure.name,message:'Opdracht mislukt. Controleer configuratie, databasebereikbaarheid of herstelvoorwaarden; details en credentials worden niet gelogd.'}));
 process.exitCode=1;
}
