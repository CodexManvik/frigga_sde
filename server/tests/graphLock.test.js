import request from 'supertest';
import app from '../src/app.js';
import { Service } from '../src/models/Service.js';
import { Dependency } from '../src/models/Dependency.js';
import { GraphLock } from '../src/models/GraphLock.js';
import { acquireGraphLock, releaseGraphLock, withGraphLock } from '../src/services/graphLock.js';
import { addDependencyLocked } from '../src/services/dependencyService.js';
import { removeOrphanEdges } from '../src/services/serviceService.js';
import { connect, disconnect } from './helpers/db.js';

beforeAll(connect);
afterAll(disconnect);
afterEach(() =>
  Promise.all([Service.deleteMany({}), Dependency.deleteMany({}), GraphLock.deleteMany({})]),
);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function createServices(...slugs) {
  for (const slug of slugs) {
    await request(app).post('/api/services').send({ slug, name: slug, tier: 2, ownerTeam: 'x' }).expect(201);
  }
}

describe('graph lease (works across API instances)', () => {
  it('never lets two holders run at the same time', async () => {
    let active = 0;
    let maxActive = 0;
    const holder = () =>
      withGraphLock(async () => {
        active += 1;
        maxActive = Math.max(maxActive, active);
        await sleep(40);
        active -= 1;
      });
    await Promise.all([holder(), holder(), holder(), holder()]);
    expect(maxActive).toBe(1);
  });

  it('lets a new holder take over a lease that a crashed holder left behind', async () => {
    await acquireGraphLock({ ttlMs: 50, waitMs: 1000 }); // never released
    await sleep(80);
    const owner = await acquireGraphLock({ ttlMs: 1000, waitMs: 200 });
    expect(owner).toEqual(expect.any(String));
  });

  it('keeps the lease while a task runs longer than the TTL', async () => {
    let second;
    await withGraphLock(
      async () => {
        await sleep(40);
        // The 100 ms TTL has expired by now. Without renewal this would succeed.
        second = await acquireGraphLock({ ttlMs: 1000, waitMs: 60 }).then(
          () => 'acquired',
          (err) => err.code,
        );
        await sleep(160);
      },
      { ttlMs: 100, waitMs: 1000 },
    );
    expect(second).toBe('BUSY');
  });

  it('fails with LEASE_LOST if the lease was taken over during the task', async () => {
    let thief;
    const run = withGraphLock(
      async () => {
        await GraphLock.deleteMany({}); // the lease disappears (expired and taken over)
        thief = await acquireGraphLock({ ttlMs: 5000, waitMs: 200 });
        await sleep(120); // long enough for a heartbeat to notice
        return 'done';
      },
      { ttlMs: 90, waitMs: 1000 },
    );
    await expect(run).rejects.toMatchObject({ code: 'LEASE_LOST', status: 503 });
    // the thief's lease is untouched
    expect(await GraphLock.findOne({ owner: thief })).not.toBeNull();
  });

  it('does not let a stale holder release someone else’s lease', async () => {
    const stale = await acquireGraphLock({ ttlMs: 30, waitMs: 1000 });
    await sleep(50);
    const current = await acquireGraphLock({ ttlMs: 5000, waitMs: 200 });
    await releaseGraphLock(stale);
    expect(await GraphLock.findById('dependency-graph')).toMatchObject({ owner: current });
  });

  it('answers 503 BUSY when the lease cannot be had in time', async () => {
    await acquireGraphLock({ ttlMs: 5000, waitMs: 200 });
    await expect(acquireGraphLock({ ttlMs: 5000, waitMs: 100 })).rejects.toMatchObject({
      code: 'BUSY',
      status: 503,
    });
  });

  it('stops a -> b and b -> a racing in from two instances (no in-process queue)', async () => {
    await createServices('alpha', 'beta');
    const results = await Promise.allSettled([
      addDependencyLocked({ from: 'alpha', to: 'beta', type: 'sync', critical: true }),
      addDependencyLocked({ from: 'beta', to: 'alpha', type: 'sync', critical: true }),
    ]);
    const codes = results.map((r) => (r.status === 'fulfilled' ? 'created' : r.reason.code)).sort();
    expect(codes).toEqual(['CYCLE_DETECTED', 'created']);
    expect(await Dependency.countDocuments()).toBe(1);
  });
});

describe('orphan sweep', () => {
  it('removes edges whose service is gone and keeps the rest', async () => {
    await createServices('alpha', 'beta', 'gamma');
    await request(app).post('/api/dependencies').send({ from: 'alpha', to: 'beta', type: 'sync' }).expect(201);
    await request(app).post('/api/dependencies').send({ from: 'beta', to: 'gamma', type: 'sync' }).expect(201);
    await Service.deleteOne({ slug: 'gamma' }); // as if a crash or a manual edit left beta -> gamma

    expect(await removeOrphanEdges()).toBe(1);
    expect(await Dependency.countDocuments()).toBe(1);
  });
});
