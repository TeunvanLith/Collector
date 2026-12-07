import { readdir, readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
async function scan(dir) {
 for (const entry of await readdir(dir, {withFileTypes:true})) {
  const path = join(dir,entry.name);
  if (entry.isDirectory()) await scan(path);
  else if (/\.(?:js|mjs|cjs)$/.test(path)) {
   const result=spawnSync(process.execPath,['--check',path],{stdio:'inherit'});
   if(result.status !== 0) process.exit(1);
  }
 }
}
for(const dir of ['src','public','scripts','tests','vendor']) await scan(dir);
JSON.parse(await readFile('package.json','utf8'));
await import('./verify-source.mjs');
console.log('JavaScript syntax en bronintegriteit gecontroleerd. Geen bundelbuild nodig; Node serveert statische UI.');

