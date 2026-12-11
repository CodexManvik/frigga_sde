import { Dependency } from '../models/Dependency.js';
import { Service } from '../models/Service.js';
import { wouldCreateCycle } from '../graph/cycle.js';
import { blastRadius } from '../graph/blastRadius.js';
import { conflictError, cycleDetectedError, notFoundError } from '../errors.js';

// An edge in the shape the API and the graph functions use: slugs, not ids.
function toEdge(dependency) {
  return {
    id: dependency.id,
    from: dependency.from.slug,
    to: dependency.to.slug,
    type: dependency.type,
    critical: dependency.critical,
  };
}

// Every edge as { id, from, to, type, critical } with slugs.
// Edges whose service no longer exists are skipped.
export async function loadEdges() {
  const dependencies = await Dependency.find()
    .populate('from', 'slug')
    .populate('to', 'slug');
  return dependencies.filter((d) => d.from && d.to).map(toEdge);
}

async function findServiceOrThrow(slug, field) {
  const service = await Service.findOne({ slug });
  if (!service) {
    throw notFoundError(`Service '${slug}' not found`, [
      { path: field, message: `Service '${slug}' not found` },
    ]);
  }
  return service;
}

// Adding an edge is check-then-insert: read the graph, look for a cycle, then
// create. Two requests at once (a -> b and b -> a) could both pass the check.
// Running adds one at a time closes that gap within this process. It does not
// cover several server instances; that would need a Mongo transaction on a
// replica set or a lock document.
let addQueue = Promise.resolve();
function oneAtATime(task) {
  const run = addQueue.then(task, task);
  addQueue = run.catch(() => {});
  return run;
}

export function addDependency(input) {
  return oneAtATime(() => addDependencyNow(input));
}

async function addDependencyNow({ from, to, type, critical }) {
  const fromService = await findServiceOrThrow(from, 'from');
  const toService = await findServiceOrThrow(to, 'to');

  const existing = await Dependency.exists({ from: fromService._id, to: toService._id });
  if (existing) {
    const message = `${from} already depends on ${to}`;
    throw conflictError(message, [{ path: 'to', message }]);
  }

  const cycle = wouldCreateCycle(await loadEdges(), from, to);
  if (cycle) {
    const message = `Adding ${from} -> ${to} would create a cycle: ${cycle.join(' -> ')}`;
    throw cycleDetectedError(message, [{ path: 'to', message, cycle }]);
  }

  const dependency = await Dependency.create({
    from: fromService._id,
    to: toService._id,
    type,
    critical,
  });
  return {
    id: dependency.id,
    from,
    to,
    type: dependency.type,
    critical: dependency.critical,
  };
}

export async function removeDependency(id) {
  const deleted = await Dependency.findByIdAndDelete(id);
  if (!deleted) {
    throw notFoundError(`Dependency '${id}' not found`);
  }
}

export async function getGraph() {
  const [nodes, edges] = await Promise.all([Service.find().sort({ slug: 1 }), loadEdges()]);
  return { nodes, edges };
}

// Every service affected if `slug` fails, with name, tier and hop distance.
export async function getBlastRadius(slug, { depth, criticalOnly }) {
  await findServiceOrThrow(slug, 'slug');

  const affected = blastRadius(await loadEdges(), slug, { maxDepth: depth, criticalOnly });

  const services = await Service.find({ slug: { $in: affected.map((a) => a.slug) } });
  const bySlug = new Map(services.map((s) => [s.slug, s]));

  return affected.map(({ slug: affectedSlug, hops }) => ({
    slug: affectedSlug,
    name: bySlug.get(affectedSlug)?.name,
    tier: bySlug.get(affectedSlug)?.tier,
    hops,
  }));
}
