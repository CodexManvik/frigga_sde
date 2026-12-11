import { Service } from '../models/Service.js';
import { Dependency } from '../models/Dependency.js';
import { conflictError, notFoundError } from '../errors.js';
import { withGraphLock } from './graphLock.js';

// Escape user text so it is matched literally inside a RegExp.
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function findBySlugOrThrow(slug) {
  const service = await Service.findOne({ slug });
  if (!service) {
    throw notFoundError(`Service '${slug}' not found`);
  }
  return service;
}

export async function listServices({ tier, ownerTeam, q } = {}) {
  const filter = {};
  if (tier !== undefined) filter.tier = tier;
  if (ownerTeam !== undefined) filter.ownerTeam = ownerTeam;
  if (q !== undefined) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ name: pattern }, { slug: pattern }, { description: pattern }];
  }
  return Service.find(filter).sort({ slug: 1 });
}

// One side of an edge as shown on the service detail page.
function toLink(dependency, other) {
  return {
    id: dependency.id,
    slug: other.slug,
    name: other.name,
    tier: other.tier,
    type: dependency.type,
    critical: dependency.critical,
  };
}

const bySlug = (a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0);

export async function getServiceBySlug(slug) {
  const service = await findBySlugOrThrow(slug);

  const [outgoing, incoming] = await Promise.all([
    Dependency.find({ from: service._id }).populate('to', 'slug name tier'),
    Dependency.find({ to: service._id }).populate('from', 'slug name tier'),
  ]);

  return {
    ...service.toJSON(),
    // Services this one needs.
    dependsOn: outgoing.filter((d) => d.to).map((d) => toLink(d, d.to)).sort(bySlug),
    // Services that need this one.
    dependedOnBy: incoming.filter((d) => d.from).map((d) => toLink(d, d.from)).sort(bySlug),
  };
}

export async function createService(data) {
  const existing = await Service.exists({ slug: data.slug });
  if (existing) {
    throw conflictError(`Service '${data.slug}' already exists`, [
      { path: 'slug', message: 'slug already exists' },
    ]);
  }
  return Service.create(data);
}

export async function updateService(slug, changes) {
  const service = await findBySlugOrThrow(slug);
  for (const [key, value] of Object.entries(changes)) {
    // null means "clear this field"; setting undefined removes it on save.
    service.set(key, value === null ? undefined : value);
  }
  // save() runs every schema validator on the updated document.
  await service.save();
  return service;
}

// Refuses to delete a service others depend on, unless force is true; then it
// deletes every edge touching the service (both directions) and the service.
// Its own outgoing edges never block deletion.
// Holds the graph lease, so no dependency can be added to the service between
// the dependents check and the delete.
export function removeService(slug, options) {
  return withGraphLock(() => removeServiceNow(slug, options));
}

async function removeServiceNow(slug, { force = false } = {}) {
  const service = await findBySlugOrThrow(slug);

  if (!force) {
    const incoming = await Dependency.find({ to: service._id }).populate('from', 'slug');
    const dependents = incoming
      .filter((d) => d.from)
      .map((d) => d.from.slug)
      .sort();
    if (dependents.length > 0) {
      const noun = dependents.length === 1 ? 'service depends' : 'services depend';
      throw conflictError(
        `Cannot delete ${slug}: ${dependents.length} ${noun} on it`,
        dependents.map((dependent) => ({
          path: 'dependents',
          slug: dependent,
          message: `${dependent} depends on ${slug}`,
        })),
      );
    }
  }

  // No transaction (standalone MongoDB): edges go first, so a crash in between
  // leaves the service in place with no edges, and retrying the delete
  // finishes it. Edges never point at a missing service; the startup sweep
  // (removeOrphanEdges) cleans up any that older data or manual edits left.
  await Dependency.deleteMany({ $or: [{ from: service._id }, { to: service._id }] });
  await service.deleteOne();
}

// Deletes edges whose service no longer exists. Run once at startup.
export async function removeOrphanEdges() {
  const ids = await Service.distinct('_id');
  const { deletedCount } = await Dependency.deleteMany({
    $or: [{ from: { $nin: ids } }, { to: { $nin: ids } }],
  });
  return deletedCount;
}
