import request from 'supertest';
import app from '../src/app.js';
import { Service } from '../src/models/Service.js';
import { Dependency } from '../src/models/Dependency.js';
import { connect, disconnect } from './helpers/db.js';

beforeAll(connect);
afterAll(disconnect);
afterEach(() => Promise.all([Service.deleteMany({}), Dependency.deleteMany({})]));

const SERVICES = [
  { slug: 'gateway', name: 'API Gateway', tier: 1, ownerTeam: 'platform' },
  { slug: 'checkout', name: 'Checkout', tier: 1, ownerTeam: 'commerce' },
  { slug: 'payments', name: 'Payments', tier: 1, ownerTeam: 'payments-team' },
  { slug: 'ledger', name: 'Ledger', tier: 2, ownerTeam: 'payments-team' },
  { slug: 'inventory', name: 'Inventory', tier: 2, ownerTeam: 'commerce' },
  { slug: 'search', name: 'Search', tier: 2, ownerTeam: 'discovery' },
  { slug: 'catalog', name: 'Catalog', tier: 3, ownerTeam: 'discovery' },
];

// "from depends on to"
const EDGES = [
  { from: 'gateway', to: 'checkout', type: 'sync' },
  { from: 'gateway', to: 'search', type: 'sync' },
  { from: 'checkout', to: 'payments', type: 'sync' },
  { from: 'checkout', to: 'inventory', type: 'async', critical: false },
  { from: 'payments', to: 'ledger', type: 'datastore' },
  { from: 'search', to: 'catalog', type: 'sync' },
];

const addDependency = (body) => request(app).post('/api/dependencies').send(body);

async function seedGraph() {
  for (const service of SERVICES) {
    await request(app).post('/api/services').send(service).expect(201);
  }
  const created = [];
  for (const edge of EDGES) {
    const res = await addDependency(edge).expect(201);
    created.push(res.body);
  }
  return created;
}

describe('Dependencies (workflow 2)', () => {
  it('adds dependencies and returns them in slug form', async () => {
    const [first] = await seedGraph();

    expect(first).toEqual({
      id: expect.any(String),
      from: 'gateway',
      to: 'checkout',
      type: 'sync',
      critical: true,
    });
  });

  it('rejects a duplicate edge with 409 CONFLICT', async () => {
    await seedGraph();

    const res = await addDependency({ from: 'checkout', to: 'payments', type: 'sync' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('returns 404 naming the missing service', async () => {
    await seedGraph();

    const res = await addDependency({ from: 'checkout', to: 'shipping', type: 'sync' });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.error.message).toContain('shipping');
    expect(res.body.error.details).toEqual([
      { path: 'to', message: "Service 'shipping' not found" },
    ]);
  });

  it('rejects a self-dependency with 400', async () => {
    await seedGraph();

    const res = await addDependency({ from: 'ledger', to: 'ledger', type: 'sync' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual([
      { path: 'to', message: 'A service cannot depend on itself' },
    ]);
  });

  it('rejects a cyclic edge with 409 CYCLE_DETECTED and the exact path', async () => {
    await seedGraph();

    const res = await addDependency({ from: 'ledger', to: 'checkout', type: 'sync' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CYCLE_DETECTED');
    expect(res.body.error.details).toHaveLength(1);
    expect(res.body.error.details[0]).toMatchObject({
      path: 'to',
      cycle: ['ledger', 'checkout', 'payments', 'ledger'],
    });
    expect(await Dependency.countDocuments()).toBe(EDGES.length);
  });

  it('computes blast radius with names, tiers and hops', async () => {
    await seedGraph();

    const res = await request(app).get('/api/services/ledger/blast-radius');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      { slug: 'payments', name: 'Payments', tier: 1, hops: 1 },
      { slug: 'checkout', name: 'Checkout', tier: 1, hops: 2 },
      { slug: 'gateway', name: 'API Gateway', tier: 1, hops: 3 },
    ]);
  });

  it('respects depth', async () => {
    await seedGraph();

    const res = await request(app).get('/api/services/ledger/blast-radius?depth=2');

    expect(res.status).toBe(200);
    expect(res.body.map((s) => [s.slug, s.hops])).toEqual([
      ['payments', 1],
      ['checkout', 2],
    ]);
  });

  it('respects criticalOnly', async () => {
    await seedGraph();

    const all = await request(app).get('/api/services/inventory/blast-radius');
    expect(all.body.map((s) => [s.slug, s.hops])).toEqual([
      ['checkout', 1],
      ['gateway', 2],
    ]);

    const criticalOnly = await request(app).get(
      '/api/services/inventory/blast-radius?criticalOnly=true',
    );
    expect(criticalOnly.status).toBe(200);
    expect(criticalOnly.body).toEqual([]);
  });

  it('rejects an out-of-range depth with 400', async () => {
    await seedGraph();

    const res = await request(app).get('/api/services/ledger/blast-radius?depth=0');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 404 for the blast radius of an unknown service', async () => {
    const res = await request(app).get('/api/services/nope/blast-radius');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('lists dependsOn and dependedOnBy on the service detail', async () => {
    await seedGraph();

    const res = await request(app).get('/api/services/checkout');

    expect(res.status).toBe(200);
    expect(res.body.dependsOn.map((d) => d.slug)).toEqual(['inventory', 'payments']);
    expect(res.body.dependsOn[0]).toEqual({
      id: expect.any(String),
      slug: 'inventory',
      name: 'Inventory',
      tier: 2,
      type: 'async',
      critical: false,
    });
    expect(res.body.dependedOnBy.map((d) => d.slug)).toEqual(['gateway']);
  });
});

describe('Graph', () => {
  it('returns nodes and slug-based edges', async () => {
    await seedGraph();

    const res = await request(app).get('/api/graph');

    expect(res.status).toBe(200);
    expect(res.body.nodes.map((n) => n.slug)).toEqual(
      SERVICES.map((s) => s.slug).sort(),
    );
    expect(res.body.edges).toHaveLength(EDGES.length);
    expect(res.body.edges).toContainEqual({
      id: expect.any(String),
      from: 'checkout',
      to: 'inventory',
      type: 'async',
      critical: false,
    });
  });
});

describe('Deleting (workflow 3)', () => {
  it('refuses to delete a service with dependents, listing them', async () => {
    await seedGraph();

    const res = await request(app).delete('/api/services/payments');

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
    expect(res.body.error.details).toEqual([
      { path: 'dependents', slug: 'checkout', message: 'checkout depends on payments' },
    ]);
    await request(app).get('/api/services/payments').expect(200);
  });

  it('force-deletes a service and every edge touching it', async () => {
    await seedGraph();

    const res = await request(app).delete('/api/services/payments?force=true');
    expect(res.status).toBe(204);

    await request(app).get('/api/services/payments').expect(404);
    const graph = await request(app).get('/api/graph');
    const touching = graph.body.edges.filter(
      (e) => e.from === 'payments' || e.to === 'payments',
    );
    expect(touching).toEqual([]);
    expect(graph.body.edges).toHaveLength(EDGES.length - 2);
  });

  it('deletes a service nothing depends on without force', async () => {
    await seedGraph();

    await request(app).delete('/api/services/gateway').expect(204);

    const graph = await request(app).get('/api/graph');
    expect(graph.body.edges.some((e) => e.from === 'gateway')).toBe(false);
  });

  it('deletes a dependency by id, then 404s', async () => {
    const created = await seedGraph();
    const { id } = created[0];

    await request(app).delete(`/api/dependencies/${id}`).expect(204);

    const again = await request(app).delete(`/api/dependencies/${id}`);
    expect(again.status).toBe(404);
    expect(again.body.error.code).toBe('NOT_FOUND');
  });

  it('returns 400, never 500, for a malformed dependency id', async () => {
    const res = await request(app).delete('/api/dependencies/not-an-id');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual([{ path: 'id', message: 'must be a valid id' }]);
  });
});

describe('concurrent adds', () => {
  it('lets only one of a -> b and b -> a through when both arrive at once', async () => {
    await request(app).post('/api/services').send({ slug: 'alpha', name: 'Alpha', tier: 2, ownerTeam: 'x' }).expect(201);
    await request(app).post('/api/services').send({ slug: 'beta', name: 'Beta', tier: 2, ownerTeam: 'x' }).expect(201);

    const results = await Promise.all([
      addDependency({ from: 'alpha', to: 'beta', type: 'sync' }),
      addDependency({ from: 'beta', to: 'alpha', type: 'sync' }),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await Dependency.countDocuments()).toBe(1);
  });
});
