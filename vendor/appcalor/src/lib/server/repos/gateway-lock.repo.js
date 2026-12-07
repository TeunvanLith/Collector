import { randomUUID } from 'node:crypto';
import { hostname } from 'node:os';
import { isIP } from 'node:net';

export function gatewayKey({ host, port }) {
 if (!isIP(host) || !Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Ongeldige gateway.');
 // Canonicalize IPv6 too: equivalent spellings must share the same lock.
 let canonical = isIP(host) === 6 ? new URL(`http://[${host}]:${port}`).hostname : host;
 const mapped = canonical.match(/^\[::ffff:([a-f0-9]{1,4}):([a-f0-9]{1,4})\]$/);
 if (mapped) { const high=parseInt(mapped[1],16),low=parseInt(mapped[2],16); canonical=[high>>8,high&255,low>>8,low&255].join('.'); }
 return JSON.stringify([canonical, port]);
}

export async function acquireGateway(db, target) {
 const _id = gatewayKey(target), token = randomUUID();
 const now = new Date();
 try {
  await db.collection('collector_gateway_locks').insertOne({ _id, token, host: target.host, port: target.port,
   owner: `${hostname()}:${process.pid}`, acquiredAt: now, heartbeatAt: now, reason: 'operation_active' }, { writeConcern: { w: 'majority' } });
 } catch (failure) {
  if (failure.code !== 11000) throw failure;
  throw Object.assign(new Error('Gateway geblokkeerd: een opdracht is actief of de vorige beëindiging is niet bevestigd. Technisch beheer moet de blokkade controleren.'), { code: 'GATEWAY_BLOCKED', status: 503 });
 }
 return { _id, token };
}

export async function heartbeatGateway(db, lock) {
 const result = await db.collection('collector_gateway_locks').updateOne(lock, { $set: { heartbeatAt: new Date() } });
 if (result.matchedCount !== 1) throw new Error('Gateway-eigenaarschap verloren.');
}

export async function finishGateway(db, lock, safe) {
 if (!safe) {
  await db.collection('collector_gateway_locks').updateOne(lock, { $set: { reason: 'termination_unconfirmed', heartbeatAt: new Date() } });
  return;
 }
 await db.collection('collector_gateway_locks').deleteOne(lock, { writeConcern: { w: 'majority' } });
}

// Private administrative CLI only. No time-based recovery and no HTTP unlock endpoint.
// Operator must stop the previous owner AND establish that gateway/bus work has ended.
export async function recoverGateway(db, { id, token, evidence, ownerStopped, gatewayIdle }) {
 if (typeof id !== 'string' || typeof token !== 'string' || token.length !== 36 ||
  ownerStopped !== true || gatewayIdle !== true || typeof evidence !== 'string' || evidence.trim().length < 20 || evidence.length > 1000)
  throw new Error('Herstel vereist de exacte token, gestopte vorige uitvoerder en bewijs dat de gatewayopdracht beëindigd is.');
 const current = await db.collection('collector_gateway_locks').findOne({ _id: id, token });
 if (!current) throw new Error('Blokkade gewijzigd of niet gevonden.');
 // Audit must succeed before release; a failed audit leaves the gateway blocked.
 await db.collection('collector_gateway_recovery').insertOne({ gatewayId: id, token, previousOwner: current.owner,
  recoveredBy: `${hostname()}:${process.pid}`, evidence: evidence.trim(), recoveredAt: new Date() }, { writeConcern: { w: 'majority' } });
 const result = await db.collection('collector_gateway_locks').deleteOne({ _id: id, token }, { writeConcern: { w: 'majority' } });
 if (result.deletedCount !== 1) throw new Error('Blokkade gewijzigd; niets vrijgegeven.');
}
