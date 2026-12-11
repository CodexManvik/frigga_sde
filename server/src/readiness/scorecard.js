import { RULES } from './rules.js';

// Runs every applicable rule against one service.
// Returns { slug, name, tier, passed, applicable, score, results, failed } where
//   results: every rule, in rule order, as { id, description, status }
//            with status 'pass' | 'fail' | 'na' (the rule does not apply)
//   failed:  the failing rules only, as { id, description }
//   score:   passed / applicable, rounded to 2 decimals
// Clients draw the scorecard from `results`, so the rule list lives only here.
export function scorecard(service, context = { dependsOn: [] }, rules = RULES) {
  const results = rules.map(({ id, description, appliesTo, check }) => ({
    id,
    description,
    status: !appliesTo(service) ? 'na' : check(service, context) ? 'pass' : 'fail',
  }));
  const failed = results
    .filter((r) => r.status === 'fail')
    .map(({ id, description }) => ({ id, description }));
  const applicable = results.filter((r) => r.status !== 'na');
  const passed = applicable.length - failed.length;

  return {
    slug: service.slug,
    name: service.name,
    tier: service.tier,
    passed,
    applicable: applicable.length,
    results,
    failed,
    score: applicable.length === 0 ? 1 : Math.round((passed / applicable.length) * 100) / 100,
  };
}

// Worst first: lowest score, then most critical tier, then slug.
export function byWorstFirst(a, b) {
  return a.score - b.score || a.tier - b.tier || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0);
}
