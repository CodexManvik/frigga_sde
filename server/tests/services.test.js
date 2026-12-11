import request from 'supertest';
import app from '../src/app.js';
import { Service } from '../src/models/Service.js';
import { connect, disconnect } from './helpers/db.js';

beforeAll(connect);
afterAll(disconnect);
afterEach(() => Service.deleteMany({}));

const checkout = {
  slug: 'checkout',
  name: 'Checkout',
  tier: 1,
  ownerTeam: 'payments-team',
};

const createService = (body) => request(app).post('/api/services').send(body);

describe('Services API (workflow 1)', () => {
  it('creates a service and returns 201 with defaults', async () => {
    const res = await createService(checkout);

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ slug: 'checkout', tier: 1, lifecycle: 'production' });
    expect(res.body.id).toEqual(expect.any(String));
    expect(res.body._id).toBeUndefined();
  });

  it('rejects a bad body with 400 and field details', async () => {
    const res = await createService({ slug: 'Bad Slug!', tier: 4, ownerTeam: 'x' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const paths = res.body.error.details.map((d) => d.path);
    expect(paths).toEqual(expect.arrayContaining(['slug', 'tier', 'name']));
  });

  it('rejects a duplicate slug with 409 CONFLICT', async () => {
    await createService(checkout).expect(201);

    const res = await createService({ ...checkout, name: 'Checkout again' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
    expect(res.body.error.details).toEqual([{ path: 'slug', message: 'slug already exists' }]);
  });

  it('returns 404 for an unknown slug and empty dependency lists for a known one', async () => {
    const missing = await request(app).get('/api/services/nope');
    expect(missing.status).toBe(404);
    expect(missing.body.error).toMatchObject({ code: 'NOT_FOUND', details: [] });

    await createService(checkout).expect(201);
    const found = await request(app).get('/api/services/checkout');
    expect(found.status).toBe(200);
    expect(found.body).toMatchObject({ slug: 'checkout', dependsOn: [], dependedOnBy: [] });
  });

  it('updates fields with PATCH and refuses to change the slug', async () => {
    await createService(checkout).expect(201);

    const updated = await request(app)
      .patch('/api/services/checkout')
      .send({ runbookUrl: 'https://runbooks.example.com/checkout' });
    expect(updated.status).toBe(200);
    expect(updated.body.runbookUrl).toBe('https://runbooks.example.com/checkout');

    const renamed = await request(app).patch('/api/services/checkout').send({ slug: 'cart' });
    expect(renamed.status).toBe(400);
    expect(renamed.body.error.code).toBe('VALIDATION_ERROR');
    expect(renamed.body.error.details).toEqual([
      { path: 'slug', message: 'slug is not allowed' },
    ]);

    await request(app).get('/api/services/checkout').expect(200);
    await request(app).get('/api/services/cart').expect(404);
  });

  it('clears an optional field when PATCH sends null', async () => {
    await createService({ ...checkout, runbookUrl: 'https://runbooks.example.com/checkout', onCall: 'Riya' }).expect(201);

    const res = await request(app).patch('/api/services/checkout').send({ runbookUrl: null });
    expect(res.status).toBe(200);
    expect(res.body.runbookUrl).toBeUndefined();
    expect(res.body.onCall).toBe('Riya');

    const required = await request(app).patch('/api/services/checkout').send({ ownerTeam: null });
    expect(required.status).toBe(400);
  });

  it('refuses an unknown list filter instead of ignoring it', async () => {
    const res = await request(app).get('/api/services?teir=1');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('filters the list by tier', async () => {
    await createService(checkout).expect(201);
    await createService({ slug: 'search', name: 'Search', tier: 2, ownerTeam: 'discovery' }).expect(201);
    await createService({ slug: 'auth', name: 'Auth', tier: 1, ownerTeam: 'identity' }).expect(201);

    const res = await request(app).get('/api/services?tier=1');

    expect(res.status).toBe(200);
    expect(res.body.map((s) => s.slug)).toEqual(['auth', 'checkout']);
  });

  it('deletes a service with 204, after which it is 404', async () => {
    await createService(checkout).expect(201);

    const del = await request(app).delete('/api/services/checkout');
    expect(del.status).toBe(204);
    expect(del.text).toBe('');

    await request(app).get('/api/services/checkout').expect(404);
  });

  it('returns 400 VALIDATION_ERROR for a malformed JSON body', async () => {
    const res = await request(app)
      .post('/api/services')
      .set('Content-Type', 'application/json')
      .send('{"slug": "checkout",');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: { code: 'VALIDATION_ERROR', message: expect.any(String), details: [] },
    });
  });
});
