import { spawnSync } from 'node:child_process';
for(const args of [
 ...['plan','reliability','storage','replay'].map(name=>['vendor/appcalor/scripts/verify-collector-'+name+'.mjs']),
 ['--test','tests/status.test.js','tests/server.test.js','tests/database.test.js']
]) {
 const result=spawnSync(process.execPath,args,{stdio:'inherit'});
 if(result.status !== 0) process.exit(result.status || 1);
}

