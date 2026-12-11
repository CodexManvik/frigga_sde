// Mirror of server/src/readiness/rules.js (ids, descriptions, appliesTo).
// The scorecard API returns only failed rules and counts, so the client needs
// this to draw all six segments (pass / fail / not applicable).
// KEEP IN SYNC: if a rule changes on the server, change it here too.

export const RULES = [
  { id: 'has-description', description: 'Has a description', appliesTo: () => true },
  { id: 'tier1-runbook', description: 'Tier 1 services have a runbook', appliesTo: (s) => s.tier === 1 },
  {
    id: 'tier1-oncall',
    description: 'Tier 1 services have an on-call contact',
    appliesTo: (s) => s.tier === 1,
  },
  { id: 'has-repo', description: 'Has a repository link', appliesTo: () => true },
  {
    id: 'no-deprecated-deps',
    description: 'Production services do not depend on deprecated services',
    appliesTo: (s) => (s.lifecycle ?? 'production') === 'production',
  },
  {
    id: 'critical-dep-tier',
    description: 'Tier 1 services have no critical dependency on a tier 3 service',
    appliesTo: (s) => s.tier === 1,
  },
];

// One entry per rule: { id, description, status: 'pass' | 'fail' | 'na' }.
// `service` needs tier and lifecycle; `scorecard` comes from the API.
export function ruleResults(service, scorecard) {
  const failed = new Set((scorecard?.failed ?? []).map((f) => f.id));
  return RULES.map((rule) => ({
    id: rule.id,
    description: rule.description,
    status: !rule.appliesTo(service) ? 'na' : failed.has(rule.id) ? 'fail' : 'pass',
  }));
}
