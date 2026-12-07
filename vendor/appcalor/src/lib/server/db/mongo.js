// src/lib/server/db/mongo.js
import { MongoClient, ObjectId } from 'mongodb';
import { databaseEnvironment } from './runtime-env.js';
import { ensureIndexes } from './indexes.js';

let client;
let db;
let indexesDone = false;
let connectPromise;
let lastConnectError;
let lastConnectErrorAt = 0;
const CONNECT_RETRY_BACKOFF_MS = 15000;
const CONNECT_ATTEMPTS = 2;
const CONNECT_RETRY_DELAY_MS = 400;

export function toObjectId(id) {
  const s = String(id || '').trim();
  if (!ObjectId.isValid(s)) return null;
  return new ObjectId(s);
}

export function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function initConnection() {
  let lastError;
  for (let attempt = 1; attempt <= CONNECT_ATTEMPTS; attempt += 1) {
    const nextClient = new MongoClient(databaseEnvironment.MONGODB_URI, {
      serverSelectionTimeoutMS: 8000,
      connectTimeoutMS: 8000
    });

    try {
      await nextClient.connect();
      client = nextClient;
      db = client.db(databaseEnvironment.DB_NAME);
      lastConnectError = undefined;
      lastConnectErrorAt = 0;
      return { client, db };
    } catch (err) {
      lastError = err;
      try {
        await nextClient.close();
      } catch {
        // ignore close errors after failed connect
      }

      const canRetry =
        attempt < CONNECT_ATTEMPTS &&
        (isDatabaseUnavailableError(err) || err?.name === 'MongoServerSelectionError');
      if (canRetry) {
        await new Promise((resolve) => setTimeout(resolve, CONNECT_RETRY_DELAY_MS * attempt));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

export async function connectToDatabase() {
  if (!client || !db) {
    const now = Date.now();
    if (lastConnectError && now - lastConnectErrorAt < CONNECT_RETRY_BACKOFF_MS) {
      throw lastConnectError;
    }

    if (!connectPromise) {
      connectPromise = initConnection()
        .catch((err) => {
          client = undefined;
          db = undefined;
          lastConnectError = err;
          lastConnectErrorAt = Date.now();
          throw err;
        })
        .finally(() => {
          connectPromise = undefined;
        });
    }
    await connectPromise;
  }

  if (!indexesDone && process.env.APPCALOR_COLLECTOR !== '1') {
    await ensureIndexes(db);
    indexesDone = true;
  }

  return { client, db };
}

export function isDatabaseUnavailableError(err) {
  const visited = new Set();
  let current = err;

  while (current && !visited.has(current)) {
    visited.add(current);
    const code = String(current?.code || '').toUpperCase();
    const name = String(current?.name || '');
    const message = String(current?.message || '').toLowerCase();

    if (
      code === 'ETIMEOUT' ||
      code === 'ENOTFOUND' ||
      code === 'ECONNREFUSED' ||
      code === 'ESERVFAIL' ||
      name === 'MongoServerSelectionError' ||
      message.includes('querysrv') ||
      message.includes('_mongodb._tcp')
    ) {
      return true;
    }

    current = current?.cause;
  }

  return false;
}
