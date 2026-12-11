# 002. Blast radius is breadth-first search on reversed edges

**Status:** accepted

## Context

An edge `A → B` means A depends on B. If B fails, A is affected, and so is everything that depends on A. Users need to know *how far* each affected service is from the failure, because the closest ones are where to look first.

## Decision

Walk edges backwards, from the failed service to the services that point at it, breadth-first. BFS visits services in order of distance, so the first visit gives the shortest hop count, even when two paths reach the same service (a diamond). A visited set keeps every service listed once, and the walk ends even if the stored data had a cycle. Two options narrow the result: a depth cap, and `criticalOnly`, which follows only edges marked critical. A non-critical dependency degrades its consumer rather than taking it down.

The cycle check is the mirror question. Adding `from → to` closes a loop only if `from` is already reachable from `to`. A depth-first search from `to` either finds `from`, and the path it took is the loop returned to the user, or it proves the edge safe.

## Consequences

- Both are pure functions over an edge list (`server/src/graph/`), unit tested without a database.
- Each request costs O(V + E), which is fine for catalogs in the thousands of services. Larger catalogs would cache the reversed adjacency list and invalidate it on writes.
