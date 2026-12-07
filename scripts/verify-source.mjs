import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
const base = new URL('../vendor/appcalor/', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('snapshot.json',base),'utf8'));
let failed = false;
for (const [file,expected] of Object.entries(manifest.files)) {
 const hash = data => createHash('sha256').update(data).digest('hex');
 if (hash(await readFile(new URL(file,base))) !== expected) { console.error('Lokale bron gewijzigd: '+file); failed=true; }
 if (process.argv[2]) {
  try { if(hash(await readFile(resolve(process.argv[2],file))) !== expected) { console.error('AppCalor wijkt af: '+file);failed=true; } }
  catch {console.error('AppCalor-bestand ontbreekt: '+file);failed=true;}
 }
}
if(failed) process.exitCode=1; else console.log('Vastgelegde AppCalor-bronversie klopt' + (process.argv[2] ? ' en is gelijk aan opgegeven bronproject.' : '.'));

