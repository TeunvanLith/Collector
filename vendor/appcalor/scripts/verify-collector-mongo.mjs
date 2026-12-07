// Explicit opt-in integration check. Never uses the application's connection variables.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { MongoClient } from 'mongodb';
import { mergeLatest } from '../src/lib/server/repos/project-dashboard/latest-core.js';
import { saveBundleHistory, ensureBundleIndexes } from '../src/lib/server/repos/sems/bundles.repo.js';
import { emptyTemplate } from '../src/lib/project-dashboard/model.js';
if (!process.env.COLLECTOR_TEST_MONGODB_URI) throw new Error('Stel COLLECTOR_TEST_MONGODB_URI in voor een afzonderlijke replica-set testdatabase.');
const database = process.env.COLLECTOR_TEST_DB;
if (!/^collector_test_[a-z0-9_]+$/.test(database??'')) throw new Error('COLLECTOR_TEST_DB moet beginnen met collector_test_.');
const client=new MongoClient(process.env.COLLECTOR_TEST_MONGODB_URI);
await client.connect();
try {
 const db=client.db(database), projectId='test_'+randomUUID(),machineId=randomUUID();
 const time=new Date('2026-01-01T00:00:00Z');
 await db.collection('project_dashboard_latest').insertOne({_id:projectId+':'+machineId,projectId,machineId,signature:'s',readings:[{key:'P3',value:8,timestamp:new Date(+time+5000).toISOString()}]});
 const reading=(key,value,offset=0)=>({key,value,timestamp:new Date(+time+offset)});
 await mergeLatest(db,projectId,machineId,'s',[reading('P1',1),reading('P2',2)],time);
 await Promise.all([
  mergeLatest(db,projectId,machineId,'s',[reading('P1',3,1000)],new Date(+time+1000)),
  mergeLatest(db,projectId,machineId,'s',[reading('P2',4,2000)],new Date(+time+2000))
 ]);
 await mergeLatest(db,projectId,machineId,'s',[reading('P1',0)],time);
 await mergeLatest(db,projectId,machineId,'old',[reading('P1',99)],time);
 let latest=await db.collection('project_dashboard_latest').findOne({projectId,machineId});
 assert.equal(latest.signature,'s');
 assert.deepEqual(Object.fromEntries(latest.readings.map(r=>[r.key,r.value])),{P3:8,P1:3,P2:4});
 await mergeLatest(db,projectId,machineId,'s',[reading('P3',0)],time);
 assert.equal((await db.collection('project_dashboard_latest').findOne({projectId,machineId})).readings.find(r=>r.key==='P3').value,8);
 await mergeLatest(db,projectId,machineId,'s',[],new Date(+time+3000),{state:'failed'});
 latest=await db.collection('project_dashboard_latest').findOne({projectId,machineId});assert.equal(latest.readings.length,3);
 await ensureBundleIndexes(db);
 const template={...emptyTemplate('progh'),collection:['P1','P2'].map(key=>({key,store:true,mode:'every',pollSeconds:5,archiveRetentionDays:90}))};
 const bundle={projectId,machineId,signature:'s',cycleId:randomUUID(),cycleAt:time,readings:[reading('P1',1),reading('P2',2)],catalog:[],template};
 await Promise.all([saveBundleHistory({db,client},bundle),saveBundleHistory({db,client},bundle)]);
 assert.equal(await db.collection('project_dashboard_samples').countDocuments({projectId,machineId}),1);
 console.log('MongoDB atomic latest merge, concurrent updates, stale source, failed read, transactional deduplication passed. Test documents retained:',projectId);
} finally { await client.close(); }
