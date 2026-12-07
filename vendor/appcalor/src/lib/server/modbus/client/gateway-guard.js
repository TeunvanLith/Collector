import { connectToCollectorDatabase } from '../../db/collector.js';
import { acquireGateway, heartbeatGateway, finishGateway } from '../../repos/gateway-lock.repo.js';

const guards = new WeakMap();
export async function guardConnection(client, target, database = connectToCollectorDatabase) {
 const { db } = await database();
 const lock = await acquireGateway(db, target);
 const guard = { db, lock, uncertain: false, lost: false, beating: null };
 guards.set(client, guard);
 guard.timer = setInterval(() => {
  if (guard.beating) return;
  guard.beating = heartbeatGateway(db, lock).catch(() => { guard.lost = true; }).finally(() => { guard.beating = null; });
 }, 5000);
 guard.timer.unref();
}

export async function guardedIo(client, operation) {
 const guard = guards.get(client);
 if (guard?.lost || guard?.uncertain) throw Object.assign(new Error('Gateway geblokkeerd na onzekere communicatie.'), { code: 'GATEWAY_BLOCKED' });
 try { return await operation(); }
 catch (failure) {
  // A Modbus exception is a completed response. Timeout, malformed response or
  // transport failure cannot prove the gateway has finished its downstream work.
  if (guard && !Number.isInteger(failure.modbusCode)) guard.uncertain = true;
  throw failure;
 }
}

export async function unguardConnection(client, closed) {
 const guard = guards.get(client);
 if (!guard) return;
 clearInterval(guard.timer);
 await guard.beating;
 const safe = closed && !guard.uncertain && !guard.lost;
 try { await finishGateway(guard.db, guard.lock, safe); return { blocked: !safe }; }
 catch {
  // Keep the received readings available for the durable spool even if MongoDB
  // fails during cleanup. Never claim the distributed lock was released.
  console.warn(JSON.stringify({ event: 'gateway_cleanup_unconfirmed', gatewayId: guard.lock._id }));
  return { blocked: true };
 }
 finally { guards.delete(client); }
}
