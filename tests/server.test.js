import test from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startServer, parsePort } from '../src/server.js';
function get(port,path='/',headers={},method='GET'){
 return new Promise((resolve,reject)=>{
  const req=request({hostname:'127.0.0.1',port,path,headers,method},res=>{
   let body='';res.setEncoding('utf8');res.on('data',x=>body+=x);res.on('end',()=>resolve({code:res.statusCode,headers:res.headers,body}));
  });req.on('error',reject);req.end();
 });
}
test('poortvalidatie',()=>{
 for(const bad of ['0','65536','-1','abc','3100x','']) assert.throws(()=>parsePort(bad));
 assert.equal(parsePort(),3100);
});
test('alleen-lezen loopback UI, host/origin-beveiliging, health en opslaguitval',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'collector-http-'));
 const server=await startServer({directory,port:0});const port=server.address().port;
 try{
  assert.equal(server.address().address,'127.0.0.1');
  const html=await get(port);assert.equal(html.code,200);assert.ok(html.headers['content-security-policy'].includes("frame-ancestors 'none'"));
  assert.equal((await get(port,'/api/status',{},'POST')).code,405);
  assert.equal((await get(port,'/api/status',{Host:'evil.example'})).code,403);
  assert.equal((await get(port,'/api/status',{Origin:'https://evil.example'})).code,403);
  assert.equal((await get(port,'/api/status',{'Sec-Fetch-Site':'cross-site'})).code,403);
  assert.equal((await get(port,'/.env.collector')).code,404);
  assert.equal((await get(port,'/../package.json')).code,404);
  assert.equal((await get(port,'/healthz')).code,503);
  assert.equal(JSON.parse((await get(port,'/api/status')).body).state,'not-started');
  const raw={status:'active',heartbeatAt:new Date().toISOString(),machines:{m:{lastState:'successful'}}};
  await writeFile(join(directory,'status.json'),JSON.stringify(raw));
  assert.equal((await get(port,'/healthz')).code,200);
  raw.heartbeatAt=new Date(0).toISOString();
  await writeFile(join(directory,'status.json'),JSON.stringify(raw));
  assert.equal((await get(port,'/healthz')).code,503);
 }finally{await new Promise(resolve=>server.close(resolve));await rm(directory,{recursive:true,force:true});}
});

