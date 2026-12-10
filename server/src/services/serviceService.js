import { Service } from '../models/Service.js';
import { conflictError, notFoundError } from '../errors.js';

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

export async function getServiceBySlug(slug) {
  const service = await findBySlugOrThrow(slug);
  // Dependency lists are filled in Phase 4, when the Dependency model exists.
  return { ...service.toJSON(), dependsOn: [], dependedOnBy: [] };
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
  service.set(changes);
  // save() runs every schema validator on the updated document.
  await service.save();
  return service;
}

export async function removeService(slug) {
  // Phase 4 adds the dependents check and ?force=true.
  const service = await findBySlugOrThrow(slug);
  await service.deleteOne();
}
