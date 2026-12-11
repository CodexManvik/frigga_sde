// Dependency drift: the map is declared by hand, traffic is observed. These
// pure functions compare the two. No database access, so they unit test fast.

// Turns spans into service-to-service calls. A span whose parent span (in the
// same batch) belongs to a different service is one call: parent.service
// depends on span.service. Calls within one service are ignored.
// spans: [{ traceId, spanId, parentSpanId?, service }]
// returns: [{ from, to, calls }] sorted by from, then to
export function deriveCalls(spans) {
  const byId = new Map(spans.map((s) => [`${s.traceId}/${s.spanId}`, s]));
  const counts = new Map();
  for (const span of spans) {
    if (!span.parentSpanId) continue;
    const parent = byId.get(`${span.traceId}/${span.parentSpanId}`);
    if (!parent || parent.service === span.service) continue;
    const key = `${parent.service}\u0000${span.service}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts]
    .map(([key, calls]) => {
      const [from, to] = key.split('\u0000');
      return { from, to, calls };
    })
    .sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to));
}

// Compares declared edges with calls observed since `since`.
// declared: [{ from, to, critical, type }]
// observed: [{ from, to, calls, lastSeen }]
// known:    Set of catalog slugs
// returns {
//   observing:  any traffic in the window at all (if not, nothing is "stale")
//   undeclared: calls seen in traffic that the map does not have
//   stale:      declared edges with no traffic in the window
//   confirmed:  number of declared edges that traffic backs up
// }
export function driftReport({ declared, observed, known, since }) {
  const recent = observed.filter((o) => new Date(o.lastSeen) >= since);
  const seen = new Set(recent.map((o) => `${o.from}>${o.to}`));
  const onMap = new Set(declared.map((d) => `${d.from}>${d.to}`));

  const undeclared = recent
    .filter((o) => !onMap.has(`${o.from}>${o.to}`))
    .map((o) => ({
      from: o.from,
      to: o.to,
      calls: o.calls,
      lastSeen: o.lastSeen,
      // Both ends must be in the catalog before the call can go on the map.
      inCatalog: known.has(o.from) && known.has(o.to),
    }))
    .sort((a, b) => b.calls - a.calls);

  const observing = recent.length > 0;
  const stale = observing
    ? declared
        .filter((d) => !seen.has(`${d.from}>${d.to}`))
        .map(({ from, to, critical, type }) => ({ from, to, critical, type }))
    : [];

  return { observing, undeclared, stale, confirmed: declared.length - stale.length };
}
