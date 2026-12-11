# 003. Detect dependency drift from trace data

**Status:** accepted

## Context

A hand-entered map goes stale. A blast radius computed from a stale map is wrong in the dangerous direction: it misses services that really are affected.

## Decision

Accept spans in a minimal OpenTelemetry shape (`traceId`, `spanId`, `parentSpanId`, `service`) at `POST /api/traces`. A span whose parent belongs to a different service is one observed call, `parent.service → span.service`. Calls are aggregated per pair, with a count and a last-seen time. `GET /api/drift` compares them with the declared map over a window (7 days by default). It returns:

- **undeclared** calls that happen but aren't on the map;
- **stale** declared dependencies with no traffic.

The Readiness page shows both, and an undeclared call can go on the map in one click, through the normal cycle check.

The map stays the source of truth. Traffic is evidence for a person to act on, never applied automatically.

## Consequences

- Parent and child spans must arrive in the same batch to be paired. A real collector would batch per trace (OTel's tail sampling does this), or would pair by `traceId` across batches with a short buffer.
- Async calls through a queue only show up if the producer and consumer propagate trace context.
- Nothing is reported as stale while no traffic has arrived at all, so a catalog without tracing doesn't flag every edge.
