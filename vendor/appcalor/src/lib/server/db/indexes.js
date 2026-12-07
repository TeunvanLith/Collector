let done = false;

export async function ensureIndexes(db) {
  if (done) return;

  await db.collection('users').createIndex({ name: 1 }, { unique: true });
  await db.collection('users').createIndex({ email: 1 }, { unique: true });

  await db.collection('producten').createIndex({ slug: 1 }, { unique: true });

  await db.collection('projecten').createIndex({ id: 1 }, { unique: true });
  await db.collection('projecten').createIndex({ name: 1 });
  await db.collection('projecten').createIndex({ code: 1 });

  await db.collection('productAssets').createIndex({ productId: 1, group: 1, order: 1 });
  await db.collection('productAssets').createIndex({ assetId: 1 });

  await db.collection('werkbonnen').createIndex({ id: 1 }, { unique: true });
  await db.collection('werkbonnen').createIndex({ userId: 1, status: 1 });
  await db.collection('werkbonnen').createIndex({ projectSlug: 1 });
  await db.collection('werkbonnen').createIndex({ projectId: 1 });
  await db.collection('werkbonnen').createIndex({ startedAt: -1 });

  await db.collection('sessions').createIndex({ token: 1 }, { unique: true });
  await db.collection('sessions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await db.collection('loginChallenges').createIndex({ tokenHash: 1 }, { unique: true });
  await db.collection('loginChallenges').createIndex({ userId: 1 });
  await db.collection('loginChallenges').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await db.collection('trustedLoginDevices').createIndex({ tokenHash: 1 }, { unique: true });
  await db.collection('trustedLoginDevices').createIndex({ userId: 1 });
  await db.collection('trustedLoginDevices').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });

  await db.collection('notifications').createIndex({ createdAt: -1 });
  await db.collection('notifications').createIndex({ type: 1, createdAt: -1 });
  await db.collection('notifications').createIndex({ entityType: 1, entityId: 1 });

  await db.collection('notificationRecipients').createIndex({ userId: 1, readAt: 1, dismissedAt: 1, seenAt: 1 });
  await db.collection('notificationRecipients').createIndex({ userId: 1, notificationId: 1 }, { unique: true });
  await db.collection('notificationRecipients').createIndex({ notificationId: 1 });
  await db.collection('fintab').createIndex({ userId: 1 }, { unique: true });
  await db.collection('fintabSaves').createIndex({ userId: 1, updatedAt: -1 });
  await db.collection('graph_saves').createIndex({ createdAt: -1 });
  await db.collection('discovered_sources').createIndex({ projectId: 1, sourceIp: 1, sourceDeviceId: 1, slaveId: 1 }, { unique: true });
  await db.collection('discovered_sources').createIndex({ projectId: 1, lastReceivedAt: -1 });
  await db.collection('raw_telemetry').createIndex({ projectId: 1, sourceIp: 1, sourceDeviceId: 1, slaveId: 1, timestamp: -1 });
  await db.collection('device_mappings').createIndex({ id: 1 }, { unique: true });
  await db.collection('device_mappings').createIndex({ projectId: 1, sourceIp: 1, sourceDeviceId: 1, slaveId: 1, validFrom: -1 });
  await db.collection('device_mappings').createIndex({ projectId: 1, sourceIp: 1, sourceDeviceId: 1, slaveId: 1 }, { unique: true, partialFilterExpression: { validTo: null } });
  await db.collection('project_devices').createIndex({ deviceId: 1 }, { unique: true });
  await db.collection('verkooplijsten').createIndex({ listId: 1 });
  await db.collection('verkooplijsten').createIndex({ publicSlug: 1 }, { unique: true, sparse: true });
  await db.collection('verkooplijsten').createIndex({ publicSlugAliases: 1 });
  await db.collection('verkooplijst_interesses').createIndex({ listId: 1, createdAt: -1 });
  await db.collection('verkooplijst_interesses').createIndex({ interestId: 1 }, { unique: true });
  await db.collection('urenregistratie_werkgevers').createIndex({ userId: 1, nameLower: 1 }, { unique: true });
  await db.collection('urenregistratie_werkgevers').createIndex({ userId: 1, employerId: 1 }, { unique: true });
  await db.collection('urenregistratie_regels').createIndex({ userId: 1, date: -1 });
  await db.collection('urenregistratie_regels').createIndex({ userId: 1, entryId: 1 }, { unique: true });
  await db.collection('urenregistratie_regels').createIndex({ userId: 1, employerId: 1, paid: 1 });

  done = true;
}

