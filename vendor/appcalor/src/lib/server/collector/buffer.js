import { mkdir, open, rename, readdir, readFile, unlink, stat } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { hostname } from 'node:os';

export async function atomicJson(path, value) {
 const temp = `${path}.tmp`;
 const file = await open(temp, 'w', 0o600);
 try { await file.writeFile(JSON.stringify(value)); await file.sync(); }
 finally { await file.close(); }
 await rename(temp, path);
 // Persist directory entries on platforms supporting directory fsync (Linux VPS).
 if (process.platform !== 'win32') {
  const dir = await open(resolve(path, '..'), 'r');
  try { await dir.sync(); } finally { await dir.close(); }
 }
}

export class DurableBuffer {
 constructor(directory, { maxBundles = 10000, maxBytes = 256 * 1024 * 1024 } = {}) {
  this.directory = resolve(directory); this.maxBundles = maxBundles; this.maxBytes = maxBytes;
 }
 async init() {
  await mkdir(this.directory, { recursive: true, mode: 0o700 });
  const lock = join(this.directory, 'owner.json');
  try { this.owner = await open(lock, 'wx', 0o600); }
  catch (failure) {
   if (failure.code !== 'EEXIST') throw failure;
   const old = JSON.parse(await readFile(lock, 'utf8'));
   if (old.host !== hostname() || !Number.isInteger(old.pid) || old.pid < 1) throw new Error('Buffer-eigenaarschap onbekend; controleer owner.json.');
   try { process.kill(old.pid, 0); throw new Error('Deze buffer wordt al gebruikt.'); }
   catch (error) { if (error.code !== 'ESRCH') throw error; }
   // Only a proven dead local process can relinquish the local buffer. Gateway locks remain untouched.
   await unlink(lock); this.owner = await open(lock, 'wx', 0o600);
  }
  await this.owner.writeFile(JSON.stringify({ host: hostname(), pid: process.pid })); await this.owner.sync();
 }
 path(id) {
  if (!/^[a-f0-9-]{36}$/.test(id)) throw new Error('Ongeldige bundelidentiteit.');
  return join(this.directory, `${id}.json`);
 }
 async entries() {
  const files = (await readdir(this.directory)).filter(name => /^[a-f0-9-]{36}\.json$/.test(name));
  const result = [];
  for (const name of files) {
   const info = await stat(join(this.directory, name));
   if (info.size > 2 * 1024 * 1024) throw new Error('Bufferrecord te groot; handmatige controle vereist.');
   const entry = JSON.parse(await readFile(join(this.directory, name), 'utf8'));
   if (entry.bundle?.cycleId + '.json' !== name || !Number.isFinite(+new Date(entry.bundle.cycleAt))) throw new Error('Beschadigde buffer; niets verwijderd.');
   result.push({ ...entry, bytes: info.size });
  }
  return result.sort((a,b) => +new Date(a.bundle.cycleAt) - +new Date(b.bundle.cycleAt));
 }
 async hasCapacity() {
  const entries = await this.entries();
  return entries.length < this.maxBundles && entries.reduce((sum,e) => sum + e.bytes,0) + 2 * 1024 * 1024 <= this.maxBytes;
 }
 async put(bundle) {
  if (Buffer.byteLength(JSON.stringify({ bundle })) > 2 * 1024 * 1024 - 1024) throw new Error('Meetbundel te groot.');
  if (!await this.hasCapacity()) throw new Error('Meetbuffer vol; uitlezen gepauzeerd.');
  await atomicJson(this.path(bundle.cycleId), { bundle, latestDone: false, historyDone: false });
 }
 async acknowledge(entry, part) {
  if (!['latestDone','historyDone'].includes(part)) throw new Error('Onbekende bufferbestemming.');
  entry[part] = true;
  if (entry.latestDone && entry.historyDone) await unlink(this.path(entry.bundle.cycleId));
  else await atomicJson(this.path(entry.bundle.cycleId), { bundle: entry.bundle, latestDone: entry.latestDone, historyDone: entry.historyDone });
 }
 async close() { if (this.owner) { await this.owner.close(); await unlink(join(this.directory,'owner.json')); this.owner = null; } }
}
