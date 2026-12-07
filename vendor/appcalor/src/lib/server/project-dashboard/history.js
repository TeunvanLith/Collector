// Pure transitions; raw values only. Duplicate/late samples never advance state.
export function advanceHistory(previous, reading, policy, signature, retentionDays) {
 const timestamp = new Date(reading.timestamp);
 const mode = policy.mode === 'change' ? 'onChange' : policy.mode;
 if (!['every', 'onChange', 'interval', 'aggregate', 'latest'].includes(mode)) return null;
 if (!Number.isFinite(+timestamp) || reading.value == null || !['number','boolean','string'].includes(typeof reading.value) ||
  (typeof reading.value === 'number' && !Number.isFinite(reading.value))) return null;
 if (mode === 'aggregate' && typeof reading.value !== 'number') return null;
 if (previous && timestamp <= new Date(previous.lastSeenAt)) return null;
 const days = policy.archiveAfterDays ?? retentionDays;
 const archiveDates = time => ({ archiveAt: new Date(+time + days * 86400000),
  ...(policy.archiveRetentionDays != null ? { expiresAt: new Date(+time + (days + policy.archiveRetentionDays) * 86400000) } : {}) });
 const policyKey = JSON.stringify([signature, mode, policy.everyN ?? 1, policy.pollSeconds, days, policy.archiveRetentionDays ?? null, policy.intervalSeconds ?? 300, policy.aggregateSeconds ?? 300]);
 const reset = !previous || previous.policyKey !== policyKey;
 const gap = previous && timestamp - new Date(previous.lastSeenAt) > Math.max(15000, policy.pollSeconds * 3000);
 const count = reset || (mode === 'every' && gap) ? 1 : previous.count + 1;
 const state = { policyKey, count, lastSeenAt: timestamp, segment: null, aggregate: null,
  lastStoredAt: reset ? null : previous.lastStoredAt ?? null };
 let closed = null, record = null, latest = null;
 if (previous?.segment && (reset || gap || previous.segment.value !== reading.value)) {
  const { expiresAt: legacyExpiry, ...segment } = previous.segment;
  // Preserve the closed period's own policy. Legacy expiresAt meant active retention.
  const closedDates = segment.archiveAt
   ? (legacyExpiry ? { expiresAt: legacyExpiry } : {})
   : legacyExpiry ? { archiveAt: legacyExpiry } : archiveDates(new Date(segment.lastSeenAt));
  closed = { ...segment, ...closedDates,
   endAt: reset || gap ? segment.lastSeenAt : timestamp,
   endReason: reset ? 'configuration' : gap ? 'gap' : 'change' };
 }
 if (mode === 'onChange') {
  const old = !reset && !gap && !closed ? previous?.segment : null;
  state.segment = { mode: 'onChange', signature, value: reading.value,
   startAt: old?.startAt ?? timestamp, lastSeenAt: timestamp, endAt: null, ...archiveDates(timestamp) };
  record = state.segment;
 } else if (mode === 'every' && count % (policy.everyN ?? 1) === 0) {
  record = { value: reading.value, timestamp, ...archiveDates(timestamp) };
 } else if (mode === 'interval' && (!state.lastStoredAt || timestamp - new Date(state.lastStoredAt) >= (policy.intervalSeconds ?? 300) * 1000)) {
  record = { value: reading.value, timestamp, ...archiveDates(timestamp) };
  state.lastStoredAt = timestamp;
 } else if (mode === 'aggregate') {
  const size = (policy.aggregateSeconds ?? 300) * 1000;
  const windowStart = new Date(Math.floor(+timestamp / size) * size);
  const windowEnd = new Date(+windowStart + size);
  const old = !reset && +new Date(previous?.aggregate?.windowStart) === +windowStart ? previous.aggregate : null;
  const count = (old?.count ?? 0) + 1;
  state.aggregate = { mode: 'aggregate', startAt: old?.startAt ?? timestamp, windowStart, windowEnd,
   lastSeenAt: timestamp, count, min: Math.min(old?.min ?? reading.value, reading.value),
   max: Math.max(old?.max ?? reading.value, reading.value),
   mean: old ? old.mean * ((count - 1) / count) + reading.value / count : reading.value,
   ...archiveDates(windowEnd) };
  record = state.aggregate;
 } else if (mode === 'latest') {
  latest = { value: reading.value, timestamp };
 }
 return { state, closed, record, latest };
}
