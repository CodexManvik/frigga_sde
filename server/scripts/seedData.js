// Demo data: a fictional e-commerce platform. Synthetic; names are made up.
// Some gaps are deliberate, so the Readiness page has something to show:
//   orders: tier 1 without a runbook
//   fraud-check: tier 1 without an on-call contact
//   notifications, recommendations: no repository link
//   checkout: depends critically on legacy-coupons, which is tier 3 and deprecated

// Stand-in repository pages for the fictional services (docs/demo-services).
const gh = (slug) => `https://github.com/CodexManvik/servicemap/tree/main/docs/demo-services/${slug}`;
// Runbooks live in this repository (docs/runbooks), so the links open real pages.
const rb = (slug) => `https://github.com/CodexManvik/servicemap/blob/main/docs/runbooks/${slug}.md`;

export const SERVICES = [
  { slug: 'gateway', name: 'Edge gateway', tier: 1, ownerTeam: 'platform', onCall: 'Arjun Rao', repoUrl: gh('gateway'), runbookUrl: rb('gateway'), description: 'Public entry point. TLS, routing and rate limits.', tags: ['edge'] },
  { slug: 'web-storefront', name: 'Web storefront', tier: 1, ownerTeam: 'web', onCall: 'Sam Ortiz', repoUrl: gh('web-storefront'), runbookUrl: rb('web-storefront'), description: 'Server-rendered shop front.', tags: ['frontend'] },
  { slug: 'mobile-bff', name: 'Mobile BFF', tier: 2, ownerTeam: 'mobile', onCall: 'Lena Park', repoUrl: gh('mobile-bff'), description: 'Backend for the iOS and Android apps.', tags: ['mobile'] },
  { slug: 'auth', name: 'Auth', tier: 1, ownerTeam: 'identity', onCall: 'Meera Iyer', repoUrl: gh('auth'), runbookUrl: rb('auth'), description: 'Sessions, tokens and login.', tags: ['security'] },
  { slug: 'checkout', name: 'Checkout', tier: 1, ownerTeam: 'commerce', onCall: 'Riya Menon', repoUrl: gh('checkout'), runbookUrl: rb('checkout'), description: 'Cart to order: prices, coupons and payment.', tags: ['revenue'] },
  { slug: 'orders', name: 'Orders', tier: 1, ownerTeam: 'commerce', onCall: 'Dev Kapoor', repoUrl: gh('orders'), description: 'Order history and status.', tags: ['revenue'] },
  { slug: 'payments', name: 'Payments API', tier: 1, ownerTeam: 'payments', onCall: 'Kabir Shah', repoUrl: gh('payments'), runbookUrl: rb('payments'), description: 'Card and UPI payments through the payment provider.', tags: ['revenue', 'pci'] },
  { slug: 'ledger', name: 'Ledger DB', tier: 1, ownerTeam: 'payments', onCall: 'Kabir Shah', repoUrl: gh('ledger'), runbookUrl: rb('ledger'), description: 'Double-entry ledger (PostgreSQL).', tags: ['datastore', 'pci'] },
  { slug: 'fraud-check', name: 'Fraud check', tier: 1, ownerTeam: 'risk', repoUrl: gh('fraud-check'), runbookUrl: rb('fraud-check'), description: 'Scores each payment for fraud risk.', tags: ['ml'] },
  { slug: 'inventory', name: 'Inventory', tier: 2, ownerTeam: 'fulfilment', onCall: 'Neha Gupta', repoUrl: gh('inventory'), description: 'Stock levels per warehouse.' },
  { slug: 'catalog', name: 'Catalog', tier: 2, ownerTeam: 'discovery', onCall: 'Omar Siddiqui', repoUrl: gh('catalog'), description: 'Products, variants and prices.' },
  { slug: 'search', name: 'Search', tier: 2, ownerTeam: 'discovery', onCall: 'Omar Siddiqui', repoUrl: gh('search'), description: 'Product search (OpenSearch).' },
  { slug: 'recommendations', name: 'Recommendations', tier: 3, ownerTeam: 'discovery', lifecycle: 'experimental', description: '"You may also like" model.', tags: ['ml'] },
  { slug: 'notifications', name: 'Notifications', tier: 3, ownerTeam: 'messaging', description: 'Email, SMS and push.' },
  { slug: 'legacy-coupons', name: 'Legacy coupons', tier: 3, ownerTeam: 'commerce', lifecycle: 'deprecated', repoUrl: gh('legacy-coupons'), description: 'Old coupon engine. Being replaced by checkout pricing.' },
];

// [from, to, type, critical]  "from depends on to"
export const DEPENDENCIES = [
  ['gateway', 'web-storefront', 'sync', true],
  ['gateway', 'mobile-bff', 'sync', true],
  ['gateway', 'auth', 'sync', true],
  ['web-storefront', 'checkout', 'sync', true],
  ['web-storefront', 'search', 'sync', true],
  ['web-storefront', 'recommendations', 'sync', false],
  ['mobile-bff', 'checkout', 'sync', true],
  ['mobile-bff', 'orders', 'sync', true],
  ['mobile-bff', 'auth', 'sync', true],
  ['search', 'catalog', 'sync', true],
  ['recommendations', 'catalog', 'async', false],
  ['checkout', 'payments', 'sync', true],
  ['checkout', 'inventory', 'sync', true],
  ['checkout', 'auth', 'sync', true],
  ['checkout', 'legacy-coupons', 'sync', true],
  ['orders', 'payments', 'sync', true],
  ['orders', 'notifications', 'async', false],
  ['payments', 'ledger', 'datastore', true],
  ['payments', 'fraud-check', 'sync', true],
  ['catalog', 'inventory', 'async', false],
];

// Demo traffic for drift detection. Every declared dependency shows up in
// traces except one, and two calls happen that nobody put on the map:
//   stale:      catalog -> inventory (declared, no traffic in the window)
//   undeclared: orders -> inventory, fraud-check -> ledger
export const QUIET_DEPENDENCIES = [['catalog', 'inventory']];
export const UNDECLARED_CALLS = [
  ['orders', 'inventory'],
  ['fraud-check', 'ledger'],
];
