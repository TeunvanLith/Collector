import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { DurableBuffer } from '../src/lib/server/collector/buffer.js';
import { gatewayKey, acquireGateway, finishGateway, heartbeatGateway, recoverGateway } from '../src/lib/server/repos/gateway-lock.repo.js';
import { guardConnection, guardedIo, unguardConnection } from '../src/lib/server/modbus/client/gateway-guard.js';
const locks = new Map(), audit=[];
const matches = (r,q) => r && Object.entries(q).every(([k,v])=>r[k]===v);
const db = { collection: name => ({
 async insertOne(row) { if(name === 'collector_gateway_recovery'){audit.push(row);return;} if(locks.has(row._id)) throw Object.assign(new Error(),{code:11000}); locks.set(row._id,structuredClone(row)); },
 async findOne(q) { const r=locks.get(q._id);return matches(r,q)?structuredClone(r):null; },
 async updateOne(q,u) { const r=locks.get(q._id);if(!matches(r,q))return{matchedCount:0};Object.assign(r,u.$set);return{matchedCount:1}; },
 async deleteOne(q) { if(!matches(locks.get(q._id),q))return{deletedCount:0};locks.delete(q._id);return{deletedCount:1}; }
}) };
const target = { host:'127.0.0.1',port:502 };
assert.equal(gatewayKey(target),gatewayKey({host:'::ffff:127.0.0.1',port:502}));
const owner=await acquireGateway(db,target);
locks.get(owner._id).heartbeatAt=new Date(0);
await assert.rejects(acquireGateway(db,target),{code:'GATEWAY_BLOCKED'},'Expired heartbeat must not permit a second long-running operation');
await finishGateway(db,{...owner,token:'wrong'},true);
assert.equal(locks.size,1);
await heartbeatGateway(db,owner);
await finishGateway(db,owner,false);
assert.equal(locks.get(owner._id).reason,'termination_unconfirmed');
await assert.rejects(acquireGateway(db,target),{code:'GATEWAY_BLOCKED'});
await assert.rejects(recoverGateway(db,{id:owner._id,token:owner.token,evidence:'Old process stopped; gateway reset and bus verified idle.',ownerStopped:true,gatewayIdle:false}));
assert.equal(locks.size,1);
await recoverGateway(db,{id:owner._id,token:owner.token,evidence:'Old process stopped; gateway reset and bus verified idle.',ownerStopped:true,gatewayIdle:true});
assert.equal(audit.length,1);
const next=await acquireGateway(db,target);
await finishGateway(db,owner,true);
assert.equal(locks.size,1,'Old owner cannot release new owner');
await finishGateway(db,next,true);
assert.equal(locks.size,0);
const socket = {};
await guardConnection(socket,target,async()=>({db}));
let complete;
const operation=guardedIo(socket,()=>new Promise(resolve=>complete=resolve));
for(const lock of locks.values()) lock.heartbeatAt=new Date(0);
await assert.rejects(acquireGateway(db,target),{code:'GATEWAY_BLOCKED'});
complete(42);assert.equal(await operation,42);
await unguardConnection(socket,true);assert.equal(locks.size,0);
const cleanupOutageDb={collection:name=>({...db.collection(name),deleteOne:async()=>{throw new Error('database offline');}})};
const receivedSocket={};await guardConnection(receivedSocket,target,async()=>({db:cleanupOutageDb}));
assert.equal(await guardedIo(receivedSocket,async()=>123),123);
assert.equal((await unguardConnection(receivedSocket,true)).blocked,true,'Cleanup outage must not discard received readings or claim release');
assert.equal(locks.size,1);
const cleanupLock=[...locks.values()][0];
await recoverGateway(db,{id:cleanupLock._id,token:cleanupLock.token,evidence:'Owner stopped and gateway confirmed idle after cleanup outage.',ownerStopped:true,gatewayIdle:true});
const uncertainSocket={};await guardConnection(uncertainSocket,target,async()=>({db}));
await assert.rejects(guardedIo(uncertainSocket,async()=>{throw Object.assign(new Error('timeout'),{code:'ETIMEDOUT'});}));
await unguardConnection(uncertainSocket,true);
assert.equal(locks.size,1,'Closing the socket does not prove a timed-out downstream command ended');
await assert.rejects(acquireGateway(db,target),{code:'GATEWAY_BLOCKED'});
const directory=await mkdtemp(join(tmpdir(),'appcalor-buffer-'));
try {
 const first=new DurableBuffer(directory);await first.init();
 await assert.rejects(new DurableBuffer(directory).init(),/al gebruikt/);
 const bundle={cycleId:randomUUID(),cycleAt:new Date(),readings:[{key:'P1',value:7,timestamp:new Date()}]};
 await first.put(bundle);
 let [entry]=await first.entries();await first.acknowledge(entry,'latestDone');await first.close();
 const restarted=new DurableBuffer(directory);await restarted.init();
 [entry]=await restarted.entries();assert.equal(entry.latestDone,true);assert.equal(entry.historyDone,false);assert.equal(entry.bundle.readings[0].value,7);
 await restarted.acknowledge(entry,'historyDone');assert.equal((await restarted.entries()).length,0);await restarted.close();
} finally { await rm(directory,{recursive:true,force:true}); }
console.log('Fail-closed ownership, expired heartbeat, recovery audit, wrong owner, durable partial acknowledgement and restart passed.');
