import { open } from 'node:fs/promises';
import { join } from 'node:path';

const timestamp = value => {
 const time = typeof value === 'string' ? Date.parse(value) : NaN;
 return Number.isFinite(time) ? new Date(time).toISOString() : null;
};
const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
const label = value => typeof value === 'string' ? value.slice(0, 160) : '';
export function publicStatus(raw, now = Date.now()) {
 if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Invalid status');
 const heartbeatAt = timestamp(raw.heartbeatAt);
 const stale = !heartbeatAt || now - Date.parse(heartbeatAt) > 60000 || Date.parse(heartbeatAt) > now + 5000;
 const source = raw.machines && typeof raw.machines === 'object' ? raw.machines : {};
 const machines = Object.entries(source).slice(0, 1000).map(([id, value]) => {
  const m = value && typeof value === 'object' ? value : {};
  return { id: label(id), state: ['successful','partial','failed'].includes(m.lastState) ? m.lastState : 'unknown',
   successful: count(m.successful), partial: count(m.partial), failed: count(m.failed),
   averageDurationMs: count(m.averageDurationMs), lastSuccessfulReadAt: timestamp(m.lastSuccessfulReadAt),
   lastMeasurementAt: timestamp(m.lastMeasurementAt),
   // Do not expose arbitrary driver messages, raw readings, lock tokens or environment.
   readWarning: Boolean(m.lastError), storageWarning: Boolean(raw.storageFailures?.[id]) };
 });
 const bufferedBundles = count(raw.bufferedBundles);
 let state = stale ? 'unreachable' : raw.status === 'stopping' ? 'stopped' :
  raw.status === 'starting' ? 'starting' : raw.status === 'degraded' || bufferedBundles ||
  machines.some(m => m.state !== 'successful' || m.storageWarning) ? 'degraded' :
  raw.status === 'active' ? (machines.length ? 'active' : 'idle') : 'unknown';
 return { state, stale, heartbeatAt, startedAt: timestamp(raw.startedAt), bufferedBundles,
  oldestBundleAt: timestamp(raw.oldestBundleAt), lastLatestStoredAt: timestamp(raw.lastLatestStoredAt),
  lastHistoryStoredAt: timestamp(raw.lastHistoryStoredAt), machines, truncated: Object.keys(source).length > 1000 };
}
export async function readStatus(directory) {
 let handle;
 try {
  handle = await open(join(directory, 'status.json'), 'r');
  // Bounded read, including when a file grows after stat.
  const buffer = Buffer.alloc(2 * 1024 * 1024 + 1);
  const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
  if (bytesRead >= buffer.length) throw new Error('Status too large');
  return publicStatus(JSON.parse(buffer.subarray(0, bytesRead).toString('utf8')));
 } catch (error) {
  return { state: error.code === 'ENOENT' ? 'not-started' : 'unavailable', stale: true, machines: [],
   message: error.code === 'ENOENT' ? 'Nog geen lokale collectorstatus gevonden.' : 'Lokale status niet leesbaar.' };
 } finally { await handle?.close(); }
}
export function demoStatus() {
 const now = new Date().toISOString();
 return { ...publicStatus({ status: 'degraded', startedAt: new Date(Date.now()-3600000).toISOString(),
 heartbeatAt: now, bufferedBundles: 3, oldestBundleAt: new Date(Date.now()-45000).toISOString(),
 lastLatestStoredAt: now, lastHistoryStoredAt: new Date(Date.now()-45000).toISOString(),
 machines: { 'Testproject:Warmtepomp': { lastState: 'successful', successful: 120, averageDurationMs: 180, lastSuccessfulReadAt: now, lastMeasurementAt: now },
 'Testproject:Testmachine': { lastState: 'failed', failed: 2, averageDurationMs: 2000, lastError: true } } }), demo: true };
}

