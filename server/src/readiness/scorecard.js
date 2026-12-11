import { RULES } from './rules.js';

// Runs every applicable rule against one service.
// Returns { slug, name, tier, passed, applicable, failed: [{ id, description }], score }
// where score = passed / applicable, rounded to 2 decimals.
export function scorecard(service, context = { dependsOn: [] }, rules = RULES) {
  const applicable = rules.filter((rule) => rule.appliesTo(service));
  const failed = applicable
    .filter((rule) => !rule.check(service, context))
    .map(({ id, description }) => ({ id, description }));
  const passed = applicable.length - failed.length;

  return {
    slug: service.slug,
    name: service.name,
    tier: service.tier,
    passed,
    applicable: applicable.length,
    failed,
    score: applicable.length === 0 ? 1 : Math.round((passed / applicable.length) * 100) / 100,
  };
}

// Worst first: lowest score, then most critical tier, then slug.
export function byWorstFirst(a, b) {
  return a.score - b.score || a.tier - b.tier || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0);
}
