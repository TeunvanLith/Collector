import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
let historyFails = true;
const latest=[], historical=[], acknowledged=[];
const entries=[1,2].map(n=>({bundle:{cycleId:String(n),projectId:'p',machineId:'m',cycleAt:new Date(n*1000),signature:'s',readings:[{key:'P1',value:n,timestamp:new Date(n*1000)}],template:{collection:[{store:true,mode:'every'}]}}}));
const buffer={entries:async()=>entries.filter(e=>!e.latestDone||!e.historyDone),acknowledge:async(e,p)=>{e[p]=true;acknowledged.push([e.bundle.cycleId,p]);}};
globalThis.__replay={
 randomUUID:()=> 'test',
 connectToCollectorDatabase:async()=>({db:{}}),
 connectToDatabase:async()=>({db:{}}),connectToSemsDatabase:async()=>({db:{},client:{}}),
 mergeLatest:async(_db,_project,_machine,_signature,readings)=>latest.push(readings[0].value),
 ensureBundleIndexes:async()=>{},saveBundleHistory:async(_connection,b)=>{if(historyFails)throw new Error('offline');historical.push(b.cycleId);}
};
try {
 const source=(await readFile(new URL('../src/lib/server/collector/runner.js',import.meta.url),'utf8'))
  .replace(/import\s*\{([^}]+)\}\s*from\s*'[^']+';/g,(_,names)=>'const {'+names.replace(/\bas\b/g,':')+'}=globalThis.__replay;');
 const {Collector}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
 const collector=new Collector(buffer);collector.log=()=>{};
 await collector.flush();
 assert.deepEqual(latest,[1,2],'History outage must not prevent latest processing');
 assert.deepEqual(historical,[]);assert.ok(entries.every(e=>e.latestDone&&!e.historyDone));
 historyFails=false;collector.retry.clear();await collector.flush();
 assert.deepEqual(historical,['1','2'],'Historical retry remains in machine order');
 assert.deepEqual(latest,[1,2],'Acknowledged latest is not written again');
 assert.ok(entries.every(e=>e.historyDone));
 assert.equal(acknowledged.length,4);
 console.log('Independent latest/history acknowledgements, outage buffering, ordered replay and recovery passed.');
} finally { delete globalThis.__replay; }
