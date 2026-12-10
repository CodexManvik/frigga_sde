// Edges are plain objects { from, to, critical } of service slugs, meaning
// "from depends on to". No database access here, so this is unit-testable.
//
// Direction: if checkout -> payments and payments fails, checkout fails too.
// So the services affected by `target` are found by walking edges BACKWARDS
// from it: to -> from.

// Returns [{ slug, hops }] for every service affected if `target` fails,
// sorted by hops then slug, never including `target` itself.
export function blastRadius(edges, target, { maxDepth = 10, criticalOnly = false } = {}) {
  // Reverse adjacency: slug -> slugs that depend on it.
  const dependents = new Map();
  for (const edge of edges) {
    // A missing `critical` counts as critical, like the model's default.
    if (criticalOnly && edge.critical === false) continue;
    if (!dependents.has(edge.to)) dependents.set(edge.to, []);
    dependents.get(edge.to).push(edge.from);
  }

  // BFS reaches every node first along its shortest path, so the first hops
  // value recorded is the minimum. The visited set means each service is
  // recorded once (no duplicates in diamonds) and the loop ends even if the
  // graph contains a cycle.
  const visited = new Set([target]);
  const queue = [{ slug: target, hops: 0 }];
  const affected = [];

  for (let i = 0; i < queue.length; i++) {
    const { slug, hops } = queue[i];
    if (hops === maxDepth) continue; // recorded already, but go no deeper

    for (const dependent of dependents.get(slug) ?? []) {
      if (!visited.has(dependent)) {
        visited.add(dependent);
        affected.push({ slug: dependent, hops: hops + 1 });
        queue.push({ slug: dependent, hops: hops + 1 });
      }
    }
  }

  // Plain code-unit comparison, so the order does not depend on the locale.
  return affected.sort(
    (a, b) => a.hops - b.hops || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0),
  );
}
