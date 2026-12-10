// Edges are plain objects { from, to } of service slugs, meaning
// "from depends on to". No database access here, so this is unit-testable.

// Returns null if adding the edge from -> to is safe, or the cycle it would
// create as a list of slugs, e.g. ['checkout', 'payments', 'ledger', 'checkout'].
export function wouldCreateCycle(edges, from, to) {
  if (from === to) return [from, from];

  // Forward adjacency: slug -> slugs it depends on, in input order.
  const dependsOn = new Map();
  for (const edge of edges) {
    if (!dependsOn.has(edge.from)) dependsOn.set(edge.from, []);
    dependsOn.get(edge.from).push(edge.to);
  }

  // Adding from -> to closes a loop exactly when from is already reachable
  // from to. Iterative DFS from `to`; parent records how each node was reached.
  // The visited set expands each node once, so the walk ends even if the
  // existing graph already contains a cycle.
  const stack = [to];
  const visited = new Set([to]);
  const parent = new Map();

  while (stack.length > 0) {
    const node = stack.pop();

    if (node === from) {
      // Walk back from `from` to `to`, then put it in forward order.
      const path = [];
      for (let step = from; step !== to; step = parent.get(step)) {
        path.push(step);
      }
      path.push(to);
      path.reverse(); // to, ..., from
      return [from, ...path];
    }

    for (const next of dependsOn.get(node) ?? []) {
      if (!visited.has(next)) {
        visited.add(next);
        parent.set(next, node);
        stack.push(next);
      }
    }
  }

  return null;
}
