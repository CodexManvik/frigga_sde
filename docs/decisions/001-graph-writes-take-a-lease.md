# 001. Graph writes take a lease in MongoDB, not a transaction

**Status:** accepted

## Context

Adding a dependency is check-then-insert: read every edge, run the cycle check, then insert. Deleting a service is the same: check dependents, then delete. Two requests that interleave can each pass their check and together break the rule. For example, `a → b` and `b → a` both get added, which stores a cycle.

A multi-document transaction would close this, but it needs a replica set. The demo, the Docker setup and most local MongoDB installs are standalone.

## Decision

Every graph write holds a lease: one document, `{ _id: 'dependency-graph', owner, expiresAt }`, in the `graphlocks` collection. Taking it is a single atomic `findOneAndUpdate` with `upsert`. It matches only an expired lease. If the lease is held, the upsert collides on `_id` (E11000), and the writer backs off and retries. Release deletes the lease only if `owner` matches, so a writer whose lease expired can't free the next holder's lease. Inside one process, writes are also queued, to avoid pointless contention on the database.

## Consequences

- It works across any number of API instances, on standalone MongoDB.
- A crashed holder blocks writes for at most the TTL (10 s). After that the lease is taken over (tested).
- A slow holder keeps the lease: a heartbeat renews it every third of the TTL, and only while the holder still owns it (tested, and the test fails if renewal is removed).
- If the lease is lost anyway, for example the database was unreachable for a whole TTL, the check the task made may be stale. The change then fails with `503 LEASE_LOST` instead of reporting success. The write itself can't be undone, so a fencing token or a transaction is still the complete fix.
- A writer that can't get the lease within 5 s gets `503 BUSY`, not a hang.
- Writes are serialised. That's fine for a catalog, where changes are rare, and reads never take the lease.
- With a replica set, a transaction plus a write-conflict retry would be the next step, and it would also make force delete atomic.

Tests: `server/tests/graphLock.test.js`. They fail if the lease is disabled.
