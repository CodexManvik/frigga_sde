import { wouldCreateCycle } from '../src/graph/cycle.js';
import { blastRadius } from '../src/graph/blastRadius.js';

// Pure functions: no database needed.
const edge = (from, to, critical = true) => ({ from, to, critical });

describe('wouldCreateCycle', () => {
  it('returns null when the new edge creates no cycle', () => {
    const edges = [edge('a', 'b'), edge('b', 'c')];
    expect(wouldCreateCycle(edges, 'a', 'c')).toBeNull();
  });

  it('detects a direct cycle', () => {
    const edges = [edge('a', 'b')];
    expect(wouldCreateCycle(edges, 'b', 'a')).toEqual(['b', 'a', 'b']);
  });

  it('returns the exact path of a long cycle', () => {
    const edges = [edge('payments', 'ledger'), edge('ledger', 'checkout'), edge('search', 'catalog')];
    expect(wouldCreateCycle(edges, 'checkout', 'payments')).toEqual([
      'checkout',
      'payments',
      'ledger',
      'checkout',
    ]);
  });

  it('treats a self-loop as a cycle', () => {
    expect(wouldCreateCycle([], 'a', 'a')).toEqual(['a', 'a']);
  });

  it('terminates when the existing graph already contains a cycle', () => {
    const edges = [edge('x', 'y'), edge('y', 'z'), edge('z', 'x')];
    expect(wouldCreateCycle(edges, 'a', 'x')).toBeNull();
  });
});

describe('blastRadius', () => {
  it('walks a chain backwards with hop counts', () => {
    const edges = [edge('a', 'b'), edge('b', 'c')];
    expect(blastRadius(edges, 'c')).toEqual([
      { slug: 'b', hops: 1 },
      { slug: 'a', hops: 2 },
    ]);
  });

  it('lists each service once in a diamond, with its shortest hops', () => {
    const edges = [edge('a', 'b'), edge('a', 'c'), edge('b', 'd'), edge('c', 'd')];
    expect(blastRadius(edges, 'd')).toEqual([
      { slug: 'b', hops: 1 },
      { slug: 'c', hops: 1 },
      { slug: 'a', hops: 2 },
    ]);
  });

  it('stops at maxDepth', () => {
    const edges = [edge('a', 'b'), edge('b', 'c')];
    expect(blastRadius(edges, 'c', { maxDepth: 1 })).toEqual([{ slug: 'b', hops: 1 }]);
  });

  it('ignores non-critical edges when criticalOnly is set', () => {
    const edges = [edge('a', 'b', false), edge('c', 'b'), edge('d', 'a')];
    expect(blastRadius(edges, 'b')).toEqual([
      { slug: 'a', hops: 1 },
      { slug: 'c', hops: 1 },
      { slug: 'd', hops: 2 },
    ]);
    expect(blastRadius(edges, 'b', { criticalOnly: true })).toEqual([{ slug: 'c', hops: 1 }]);
  });

  it('returns [] for a service nothing depends on', () => {
    const edges = [edge('a', 'b')];
    expect(blastRadius(edges, 'a')).toEqual([]);
  });

  it('terminates on a graph that contains a cycle and excludes the target', () => {
    const edges = [edge('a', 'b'), edge('b', 'c'), edge('c', 'a')];
    expect(blastRadius(edges, 'a')).toEqual([
      { slug: 'c', hops: 1 },
      { slug: 'b', hops: 2 },
    ]);
  });
});
