import request from 'supertest';
import app from '../src/app.js';
import { seed } from '../scripts/seed.js';
import { connect, disconnect } from './helpers/db.js';

beforeAll(async () => {
  await connect();
  await seed();
});
afterAll(disconnect);

test('seed loads 15 services and 20 dependencies', async () => {
  const graph = await request(app).get('/api/graph').expect(200);
  expect(graph.body.nodes).toHaveLength(15);
  expect(graph.body.edges).toHaveLength(20);
});

test('seed is idempotent', async () => {
  await seed();
  const graph = await request(app).get('/api/graph').expect(200);
  expect(graph.body.nodes).toHaveLength(15);
});

test('blast radius of payments on the demo graph', async () => {
  const res = await request(app).get('/api/services/payments/blast-radius').expect(200);
  expect(res.body.map(({ slug, hops }) => [slug, hops])).toEqual([
    ['checkout', 1],
    ['orders', 1],
    ['mobile-bff', 2],
    ['web-storefront', 2],
    ['gateway', 3],
  ]);
});

test('the deliberate readiness gaps show up', async () => {
  const res = await request(app).get('/api/scorecards').expect(200);
  const failed = Object.fromEntries(res.body.map((c) => [c.slug, c.failed.map((f) => f.id).sort()]));
  expect(failed.checkout).toEqual(['critical-dep-tier', 'no-deprecated-deps']);
  expect(failed.orders).toEqual(['tier1-runbook']);
  expect(failed['fraud-check']).toEqual(['tier1-oncall']);
  expect(failed.notifications).toEqual(['has-repo']);
  expect(failed.payments).toEqual([]);
});
