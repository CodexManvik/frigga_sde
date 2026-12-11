// Readiness rules. Each rule is pure: it reads a plain service object and a
// context, and never touches the database.
//
// context.dependsOn: the services this one depends on, as
//   [{ slug, tier, lifecycle, critical }]  (critical is the edge's flag)

const present = (value) => typeof value === 'string' && value.trim().length > 0;
const isTier1 = (service) => service.tier === 1;

export const RULES = [
  {
    id: 'has-description',
    description: 'Has a description',
    appliesTo: () => true,
    check: (service) => present(service.description),
  },
  {
    id: 'tier1-runbook',
    description: 'Tier 1 services have a runbook',
    appliesTo: isTier1,
    check: (service) => present(service.runbookUrl),
  },
  {
    id: 'tier1-oncall',
    description: 'Tier 1 services have an on-call contact',
    appliesTo: isTier1,
    check: (service) => present(service.onCall),
  },
  {
    id: 'has-repo',
    description: 'Has a repository link',
    appliesTo: () => true,
    check: (service) => present(service.repoUrl),
  },
  {
    id: 'no-deprecated-deps',
    description: 'Production services do not depend on deprecated services',
    appliesTo: (service) => (service.lifecycle ?? 'production') === 'production',
    check: (service, context) => !context.dependsOn.some((d) => d.lifecycle === 'deprecated'),
  },
  {
    id: 'critical-dep-tier',
    description: 'Tier 1 services have no critical dependency on a tier 3 service',
    appliesTo: isTier1,
    check: (service, context) => !context.dependsOn.some((d) => d.critical && d.tier === 3),
  },
];
