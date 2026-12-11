import { randomUUID } from 'node:crypto';
import { GraphLock } from '../models/GraphLock.js';
import { AppError } from '../errors.js';

// Graph writes are check-then-act: read the edges, decide (no cycle, no
// dependents), then write. Two writers interleaving can each pass the check
// and together break the rule, for example a -> b and b -> a both added.
// This lease makes those writes take turns across every API instance, using
// only single-document atomic operations, so it works on a standalone MongoDB
// (no replica set, so no multi-document transactions).

const LOCK_ID = 'dependency-graph';
const DUPLICATE_KEY = 11000;

export const LOCK_DEFAULTS = {
  ttlMs: 10_000, // a holder that crashes blocks others for at most this long
  waitMs: 5_000, // give up and answer 503 after waiting this long
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Takes the lease if it is free or expired. Returns the owner token.
export async function acquireGraphLock({ ttlMs, waitMs } = LOCK_DEFAULTS) {
  const owner = randomUUID();
  const deadline = Date.now() + waitMs;
  let backoff = 5;

  for (;;) {
    const now = new Date();
    try {
      // Matches only a free (expired) lease. If the lock document does not
      // exist, the upsert creates it; if it exists and is held, the upsert
      // tries to insert a second document with the same _id and fails with a
      // duplicate-key error, which is how "held" is detected atomically.
      await GraphLock.findOneAndUpdate(
        { _id: LOCK_ID, expiresAt: { $lte: now } },
        { $set: { owner, expiresAt: new Date(now.getTime() + ttlMs) } },
        { upsert: true },
      );
      return owner;
    } catch (err) {
      if (err?.code !== DUPLICATE_KEY) throw err;
    }
    if (Date.now() >= deadline) {
      throw new AppError('BUSY', 'The dependency graph is busy; try again', 503);
    }
    await sleep(backoff + Math.random() * backoff);
    backoff = Math.min(backoff * 2, 100);
  }
}

// Releases only our own lease, so a holder whose lease expired and was taken
// over cannot free the new holder's lock.
export async function releaseGraphLock(owner) {
  await GraphLock.deleteOne({ _id: LOCK_ID, owner });
}

// Extends our own lease. Matches only while we still hold it, so a holder that
// already lost the lease cannot take it back from the new one.
async function renewGraphLock(owner, ttlMs) {
  const res = await GraphLock.updateOne(
    { _id: LOCK_ID, owner, expiresAt: { $gt: new Date() } },
    { $set: { expiresAt: new Date(Date.now() + ttlMs) } },
  );
  return res.modifiedCount === 1;
}

// Runs task while holding the lease. A heartbeat renews it every third of the
// TTL, so a slow task keeps the lock instead of letting a second writer in.
// If the lease is lost anyway (the database was unreachable for a whole TTL),
// the check the task made may be stale, so it fails with 503 LEASE_LOST
// instead of reporting success.
export async function withGraphLock(task, options) {
  const ttlMs = options?.ttlMs ?? LOCK_DEFAULTS.ttlMs;
  const owner = await acquireGraphLock(options);
  let lost = false;
  const heartbeat = setInterval(() => {
    renewGraphLock(owner, ttlMs)
      .then((ok) => { if (!ok) lost = true; })
      .catch(() => {}); // a failed renewal is retried on the next beat
  }, Math.max(10, Math.floor(ttlMs / 3)));
  heartbeat.unref();
  try {
    const result = await task();
    if (lost) throw new AppError('LEASE_LOST', 'The graph lock was lost during this change; retry it', 503);
    return result;
  } finally {
    clearInterval(heartbeat);
    await releaseGraphLock(owner);
  }
}
