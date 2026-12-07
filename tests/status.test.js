import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { publicStatus, readStatus } from '../src/status.js';
test('heartbeat, lege configuratie, opslagfouten en beperkte publieke velden',()=>{
 const now=Date.now(), heartbeatAt=new Date(now).toISOString();
 const raw={status:'active',heartbeatAt,token:'secret',env:{password:'secret'},machines:{m:{lastState:'successful',lastError:'mongodb://secret',successful:3,readings:['private']}}};
 const result=publicStatus(raw,now);
 assert.equal(result.state,'active');
 assert.equal(result.machines[0].readWarning,true);
 assert.ok(!JSON.stringify(result).includes('secret'));
 assert.ok(!JSON.stringify(result).includes('private'));
 assert.equal(publicStatus({...raw,heartbeatAt:new Date(now-60001).toISOString()},now).state,'unreachable');
 assert.equal(publicStatus({...raw,heartbeatAt:'invalid'},now).state,'unreachable');
 assert.equal(publicStatus({...raw,heartbeatAt:new Date(now+6000).toISOString()},now).state,'unreachable');
 assert.equal(publicStatus({...raw,machines:{}},now).state,'idle');
 assert.equal(publicStatus({...raw,storageFailures:{m:true}},now).state,'degraded');
 assert.equal(publicStatus({...raw,bufferedBundles:1},now).state,'degraded');
 assert.equal(publicStatus({...raw,status:'stopping'},now).state,'stopped');
});
test('ontbrekende, beschadigde en te grote status blijft veilig zichtbaar',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'collector-status-'));
 try{
  assert.equal((await readStatus(directory)).state,'not-started');
  await writeFile(join(directory,'status.json'),'{"password":"secret"');
  assert.equal((await readStatus(directory)).state,'unavailable');
  await writeFile(join(directory,'status.json'),'x'.repeat(2*1024*1024+1));
  assert.equal((await readStatus(directory)).state,'unavailable');
  await writeFile(join(directory,'status.json'),JSON.stringify({status:'active',heartbeatAt:new Date().toISOString(),machines:{}}));
  assert.equal((await readStatus(directory)).state,'idle');
 }finally{await rm(directory,{recursive:true,force:true});}
});

