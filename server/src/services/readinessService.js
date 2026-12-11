import { Service } from '../models/Service.js';
import { Dependency } from '../models/Dependency.js';
import { notFoundError } from '../errors.js';
import { scorecard, byWorstFirst } from '../readiness/scorecard.js';

// Loads every service and every edge once, then builds each service's
// context in memory, so /scorecards costs two queries, not one per service.
async function loadAll() {
  const [services, dependencies] = await Promise.all([
    Service.find().lean(),
    Dependency.find().lean(),
  ]);
  const byId = new Map(services.map((s) => [String(s._id), s]));
  const dependsOn = new Map(services.map((s) => [String(s._id), []]));

  for (const edge of dependencies) {
    const to = byId.get(String(edge.to));
    const list = dependsOn.get(String(edge.from));
    if (!to || !list) continue; // edge to a service that no longer exists
    list.push({ slug: to.slug, tier: to.tier, lifecycle: to.lifecycle, critical: edge.critical });
  }
  return { services, dependsOn };
}

export async function getScorecard(slug) {
  const { services, dependsOn } = await loadAll();
  const service = services.find((s) => s.slug === slug);
  if (!service) throw notFoundError(`Service '${slug}' not found`);
  return scorecard(service, { dependsOn: dependsOn.get(String(service._id)) });
}

export async function getAllScorecards() {
  const { services, dependsOn } = await loadAll();
  return services
    .map((service) => scorecard(service, { dependsOn: dependsOn.get(String(service._id)) }))
    .sort(byWorstFirst);
}
