import request from 'supertest';
import app from '../src/app.js';
import { Service } from '../src/models/Service.js';
import { Dependency } from '../src/models/Dependency.js';
import { RULES } from '../src/readiness/rules.js';
import { scorecard, byWorstFirst } from '../src/readiness/scorecard.js';
import { connect, disconnect } from './helpers/db.js';

const rule = (id) => RULES.find((r) => r.id === id);
const noDeps = { dependsOn: [] };
const complete = {
  slug: 'payments',
  name: 'Payments',
  tier: 1,
  ownerTeam: 'payments',
  description: 'Takes card and UPI payments',
  onCall: 'Riya',
  repoUrl: 'https://github.com/acme/payments',
  runbookUrl: 'https://runbooks.acme.dev/payments',
  lifecycle: 'production',
};

describe('readiness rules (unit)', () => {
  test('has-description applies to every tier and needs a non-blank description', () => {
    expect(rule('has-description').appliesTo({ tier: 3 })).toBe(true);
    expect(rule('has-description').check({ description: 'Takes payments' }, noDeps)).toBe(true);
    expect(rule('has-description').check({ description: '  ' }, noDeps)).toBe(false);
    expect(rule('has-description').check({}, noDeps)).toBe(false);
  });

  test('tier1-runbook applies only to tier 1', () => {
    expect(rule('tier1-runbook').appliesTo({ tier: 1 })).toBe(true);
    expect(rule('tier1-runbook').appliesTo({ tier: 2 })).toBe(false);
    expect(rule('tier1-runbook').check({ runbookUrl: 'https://x.dev/rb' }, noDeps)).toBe(true);
    expect(rule('tier1-runbook').check({}, noDeps)).toBe(false);
  });

  test('tier1-oncall applies only to tier 1 and needs onCall', () => {
    expect(rule('tier1-oncall').appliesTo({ tier: 3 })).toBe(false);
    expect(rule('tier1-oncall').check({ onCall: 'Dev' }, noDeps)).toBe(true);
    expect(rule('tier1-oncall').check({}, noDeps)).toBe(false);
  });

  test('has-repo needs repoUrl on every tier', () => {
    expect(rule('has-repo').appliesTo({ tier: 2 })).toBe(true);
    expect(rule('has-repo').check({}, noDeps)).toBe(false);
  });

  test('no-deprecated-deps applies to production only and fails on a deprecated dependency', () => {
    const r = rule('no-deprecated-deps');
    expect(r.appliesTo({ lifecycle: 'experimental' })).toBe(false);
    expect(r.appliesTo({})).toBe(true); // lifecycle defaults to production
    expect(r.check({}, { dependsOn: [{ lifecycle: 'production' }] })).toBe(true);
    expect(r.check({}, { dependsOn: [{ lifecycle: 'deprecated' }] })).toBe(false);
  });

  test('critical-dep-tier fails only on a critical edge to tier 3', () => {
    const r = rule('critical-dep-tier');
    expect(r.appliesTo({ tier: 2 })).toBe(false);
    expect(r.check({}, { dependsOn: [{ tier: 3, critical: true }] })).toBe(false);
    expect(r.check({}, { dependsOn: [{ tier: 3, critical: false }] })).toBe(true);
    expect(r.check({}, { dependsOn: [{ tier: 2, critical: true }] })).toBe(true);
  });
});

describe('scorecard (unit)', () => {
  test('a complete tier 1 service passes all 6 rules', () => {
    expect(scorecard(complete, noDeps)).toMatchObject({ passed: 6, applicable: 6, failed: [], score: 1 });
  });

  test('a tier 3 service is scored only on the rules that apply to it', () => {
    const card = scorecard({ slug: 'x', tier: 3, ownerTeam: 'a', description: 'd', lifecycle: 'experimental' }, noDeps);
    expect(card.applicable).toBe(2); // has-description, has-repo
    expect(card.failed.map((f) => f.id)).toEqual(['has-repo']);
    expect(card.score).toBe(0.5);
  });

  test('results lists every rule in order with pass, fail or na', () => {
    const card = scorecard({ slug: 'x', tier: 3, ownerTeam: 'a', description: 'd', lifecycle: 'experimental' }, noDeps);
    expect(card.results.map((r) => r.id)).toEqual(RULES.map((r) => r.id));
    expect(Object.fromEntries(card.results.map((r) => [r.id, r.status]))).toEqual({
      'has-description': 'pass',
      'tier1-runbook': 'na',
      'tier1-oncall': 'na',
      'has-repo': 'fail',
      'no-deprecated-deps': 'na',
      'critical-dep-tier': 'na',
    });
  });

  test('failed rules carry id and description', () => {
    const { runbookUrl, ...noRunbook } = complete;
    const card = scorecard(noRunbook, noDeps);
    expect(card.failed).toEqual([{ id: 'tier1-runbook', description: rule('tier1-runbook').description }]);
    expect(card.score).toBe(0.83);
  });

  test('worst first sorts by score, then tier, then slug', () => {
    const cards = [
      { slug: 'b', score: 1, tier: 1 },
      { slug: 'a', score: 0.5, tier: 2 },
      { slug: 'c', score: 0.5, tier: 1 },
    ];
    expect(cards.sort(byWorstFirst).map((c) => c.slug)).toEqual(['c', 'a', 'b']);
  });
});

describe('scorecard API', () => {
  beforeAll(connect);
  afterAll(disconnect);
  afterEach(() => Promise.all([Service.deleteMany({}), Dependency.deleteMany({})]));

  const post = (path, body) => request(app).post(path).send(body);

  test('workflow 3: adding a runbook flips tier1-runbook from failed to passed', async () => {
    const { runbookUrl, ...noRunbook } = complete;
    await post('/api/services', noRunbook).expect(201);

    const before = await request(app).get('/api/services/payments/scorecard').expect(200);
    expect(before.body.failed.map((f) => f.id)).toContain('tier1-runbook');

    await request(app).patch('/api/services/payments').send({ runbookUrl }).expect(200);

    const after = await request(app).get('/api/services/payments/scorecard').expect(200);
    expect(after.body.failed).toEqual([]);
    expect(after.body.score).toBe(1);
  });

  test('dependency-based rules see the real edges', async () => {
    await post('/api/services', complete).expect(201);
    await post('/api/services', { slug: 'old-billing', name: 'Old billing', tier: 3, ownerTeam: 'payments', lifecycle: 'deprecated' }).expect(201);
    await post('/api/dependencies', { from: 'payments', to: 'old-billing', type: 'sync' }).expect(201);

    const res = await request(app).get('/api/services/payments/scorecard').expect(200);
    expect(res.body.failed.map((f) => f.id).sort()).toEqual(['critical-dep-tier', 'no-deprecated-deps']);
  });

  test('GET /scorecards lists every service worst first', async () => {
    await post('/api/services', complete).expect(201);
    await post('/api/services', { slug: 'bare', name: 'Bare', tier: 1, ownerTeam: 'web' }).expect(201);

    const res = await request(app).get('/api/scorecards').expect(200);
    expect(res.body.map((c) => c.slug)).toEqual(['bare', 'payments']);
    expect(res.body[0].score).toBeLessThan(res.body[1].score);
  });

  test('unknown service gives 404 in the standard error shape', async () => {
    const res = await request(app).get('/api/services/nope/scorecard').expect(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
