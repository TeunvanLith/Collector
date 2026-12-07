import assert from 'node:assert/strict';
import { saveBundleHistory } from '../src/lib/server/repos/sems/bundles.repo.js';
import { emptyTemplate } from '../src/lib/project-dashboard/model.js';
let collections=new Map(), fail=false;
const rows=name=>{if(!collections.has(name))collections.set(name,new Map());return collections.get(name);};
const db={collection:name=>({
 find:q=>({limit:()=>({toArray:async()=>[...rows(name).values()].filter(r=>r.projectId===q.projectId&&r.machineId===q.machineId&&r.segment)})}),
 findOne:async q=>structuredClone(rows(name).get(q._id)??null),
 replaceOne:async(q,row,{session})=>{assert.ok(session);if(fail&&name.endsWith('_state'))throw new Error('injected failure');rows(name).set(q._id,structuredClone(row));},
 updateOne:async(q,u,{session})=>{assert.ok(session);if(!rows(name).has(q._id))rows(name).set(q._id,structuredClone(u.$setOnInsert));}
})};
const client={startSession:()=>({withTransaction:async fn=>{const before=structuredClone(collections);try{await fn();}catch(e){collections=before;throw e;}},endSession:async()=>{}})};
const template={...emptyTemplate('progh'),collection:[
 {key:'P1',mode:'every',everyN:1,pollSeconds:5,store:true,archiveAfterDays:10},
 {key:'P2',mode:'interval',intervalSeconds:30,pollSeconds:5,store:true,archiveAfterDays:10},
 {key:'P3',mode:'every',pollSeconds:5,store:true,archiveAfterDays:20},
 {key:'P4',mode:'onChange',pollSeconds:5,store:true},
 {key:'P5',mode:'latest',pollSeconds:5,store:true},
 {key:'P6',mode:'every',pollSeconds:5,store:false}
]};
const cycle=(n,value=1)=>({projectId:'p',machineId:'m',cycleId:'cycle-'+n,cycleAt:new Date(1767225600000+n*5000),signature:'source',template,catalog:[],readings:['P1','P2','P3','P4','P5','P6'].map(key=>({key,value,timestamp:new Date(1767225600000+n*5000)}))});
fail=true;await assert.rejects(saveBundleHistory({db,client},cycle(0)));assert.equal(rows('project_dashboard_samples').size,0);
fail=false;await saveBundleHistory({db,client},cycle(0));
assert.equal(rows('project_dashboard_samples').size,2);
assert.equal(rows('project_dashboard_periods').size,1);
assert.deepEqual([...rows('project_dashboard_samples').values()].flatMap(r=>r.readings.map(r=>r.key)),['P1','P2','P3']);
await saveBundleHistory({db,client},cycle(0));assert.equal(rows('project_dashboard_samples').size,2,'Replay creates no duplicates');
await saveBundleHistory({db,client},cycle(1));assert.equal(rows('project_dashboard_periods').size,1,'Equal value extends period');
const second=[...rows('project_dashboard_samples').values()].filter(r=>r.cycleId==='cycle-1');assert.ok(second.every(r=>!r.readings.some(r=>r.key==='P2')));
await saveBundleHistory({db,client},cycle(2,2));assert.equal(rows('project_dashboard_periods').size,2);
assert.equal([...rows('project_dashboard_periods').values()].filter(r=>r.endAt!==null).length,1);
const count=rows('project_dashboard_samples').size;
await saveBundleHistory({db,client},{...cycle(3),template:{...template,collection:template.collection.map(p=>({...p,store:false}))}});
assert.equal(rows('project_dashboard_samples').size,count);
await saveBundleHistory({db,client},{...cycle(4),closeHistory:true,template:{...template,collection:[]}});
assert.ok([...rows('project_dashboard_periods').values()].every(r=>r.endAt!==null),'Disabling all storage closes an open change period');
assert.equal(rows('project_dashboard_samples').size,count,'Closing a period creates no empty sample bundle');
console.log('Transactional rollback, retry, every/interval grouping, latest-only, disabled history and change periods passed (mock database).');
