import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
test('databasekeuze blijft compatible; geen fallback bij uitval', async()=>{
 const env={};let appCalls=0,fail=false;
 globalThis.__routing={databaseEnvironment:env,connectToDatabase:async()=>{appCalls++;return{db:'app'};},connectToSemsDatabase:async()=>{if(fail)throw Error('offline');return{db:'isolated'};}};
 try{
  const source=(await readFile(new URL('../vendor/appcalor/src/lib/server/db/collector.js',import.meta.url),'utf8')).replace(/import\s*\{([^}]+)\}\s*from\s*'[^']+';/g,(_,names)=>'const {'+names+'}=globalThis.__routing;');
  const {connectToCollectorDatabase:connect}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
  assert.equal((await connect()).db,'app');
  env.DB_NAME_COLLECTOR='collector_data_test1';env.DB_NAME_SEMS='collector_data_test1';
  assert.equal((await connect()).db,'isolated');
  fail=true;await assert.rejects(connect(),/offline/);assert.equal(appCalls,1);
  env.DB_NAME_SEMS='wrong';await assert.rejects(connect(),/must match/);
 }finally{delete globalThis.__routing;}
});

