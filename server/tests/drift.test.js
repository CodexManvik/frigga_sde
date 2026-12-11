import request from 'supertest';
import app from '../src/app.js';
import { Service } from '../src/models/Service.js';
import { Dependency } from '../src/models/Dependency.js';
import { ObservedCall } from '../src/models/ObservedCall.js';
import { deriveCalls, driftReport } from '../src/drift/drift.js';
import { seed } from '../scripts/seed.js';
import { connect, disconnect } from './helpers/db.js';

beforeAll(connect);
afterAll(disconnect);
afterEach(() =>
  Promise.all([Service.deleteMany({}), Dependency.deleteMany({}), ObservedCall.deleteMany({})]),
);

describe('deriveCalls (unit)', () => {
  it('turns cross-service parent/child spans into counted calls', () => {
    const spans = [
      { traceId: 't1', spanId: '1', service: 'gateway' },
      { traceId: 't1', spanId: '2', parentSpanId: '1', service: 'checkout' },
      { traceId: 't1', spanId: '3', parentSpanId: '2', service: 'checkout' }, // same service: not a call
      { traceId: 't1', spanId: '4', parentSpanId: '3', service: 'payments' },
      { traceId: 't2', spanId: '1', service: 'gateway' },
      { traceId: 't2', spanId: '2', parentSpanId: '1', service: 'checkout' },
      { traceId: 't3', spanId: '9', parentSpanId: 'missing', service: 'orders' }, // parent not in batch
    ];
    expect(deriveCalls(spans)).toEqual([
      { from: 'checkout', to: 'payments', calls: 1 },
      { from: 'gateway', to: 'checkout', calls: 2 },
    ]);
  });

  it('does not mix up span ids from different traces', () => {
    const spans = [
      { traceId: 'a', spanId: '1', service: 'x' },
      { traceId: 'b', spanId: '1', service: 'y' },
      { traceId: 'b', spanId: '2', parentSpanId: '1', service: 'z' },
    ];
    expect(deriveCalls(spans)).toEqual([{ from: 'y', to: 'z', calls: 1 }]);
  });
});

describe('driftReport (unit)', () => {
  const now = new Date('2026-12-11T00:00:00Z');
  const since = new Date('2026-12-04T00:00:00Z');
  const declared = [
    { from: 'a', to: 'b', critical: true, type: 'sync' },
    { from: 'b', to: 'c', critical: false, type: 'async' },
  ];

  it('finds undeclared calls and declared edges with no traffic', () => {
    const report = driftReport({
      declared,
      observed: [
        { from: 'a', to: 'b', calls: 5, lastSeen: now },
        { from: 'a', to: 'c', calls: 9, lastSeen: now },
        { from: 'a', to: 'ghost', calls: 1, lastSeen: now },
      ],
      known: new Set(['a', 'b', 'c']),
      since,
    });
    expect(report.observing).toBe(true);
    expect(report.undeclared).toEqual([
      { from: 'a', to: 'c', calls: 9, lastSeen: now, inCatalog: true },
      { from: 'a', to: 'ghost', calls: 1, lastSeen: now, inCatalog: false },
    ]);
    expect(report.stale).toEqual([{ from: 'b', to: 'c', critical: false, type: 'async' }]);
    expect(report.confirmed).toBe(1);
  });

  it('ignores traffic older than the window and calls nothing stale without traffic', () => {
    const report = driftReport({
      declared,
      observed: [{ from: 'a', to: 'b', calls: 5, lastSeen: new Date('2026-11-01T00:00:00Z') }],
      known: new Set(['a', 'b', 'c']),
      since,
    });
    expect(report).toMatchObject({ observing: false, undeclared: [], stale: [] });
  });
});

describe('traces and drift API', () => {
  it('accepts spans with 202 and accumulates calls across batches', async () => {
    const batch = {
      spans: [
        { traceId: 't', spanId: '1', service: 'gateway' },
        { traceId: 't', spanId: '2', parentSpanId: '1', service: 'checkout' },
      ],
    };
    const first = await request(app).post('/api/traces').send(batch);
    expect(first.status).toBe(202);
    expect(first.body.calls).toEqual([{ from: 'gateway', to: 'checkout', calls: 1 }]);
    await request(app).post('/api/traces').send(batch).expect(202);
    expect(await ObservedCall.findOne({ from: 'gateway', to: 'checkout' })).toMatchObject({ calls: 2 });
  });

  it('rejects malformed spans with field details', async () => {
    const res = await request(app).post('/api/traces').send({ spans: [{ traceId: 't' }] });
    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d) => d.path)).toEqual(
      expect.arrayContaining(['spans.0.spanId', 'spans.0.service']),
    );
  });

  it('reports the seeded drift: two undeclared calls and one quiet dependency', async () => {
    await seed();
    const res = await request(app).get('/api/drift').expect(200);
    expect(res.body.observing).toBe(true);
    expect(res.body.undeclared.map((u) => `${u.from}>${u.to}`).sort()).toEqual([
      'fraud-check>ledger',
      'orders>inventory',
    ]);
    expect(res.body.stale.map((s) => `${s.from}>${s.to}`)).toEqual(['catalog>inventory']);
    expect(res.body.confirmed).toBe(19);
  });

  it('stops reporting a call once it is declared', async () => {
    await seed();
    await request(app)
      .post('/api/dependencies')
      .send({ from: 'orders', to: 'inventory', type: 'sync', critical: true })
      .expect(201);
    const res = await request(app).get('/api/drift').expect(200);
    expect(res.body.undeclared.map((u) => `${u.from}>${u.to}`)).toEqual(['fraud-check>ledger']);
  });
});
