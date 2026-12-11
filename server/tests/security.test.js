import request from 'supertest';
import { createApp } from '../src/app.js';
import { Service } from '../src/models/Service.js';
import { connect, disconnect } from './helpers/db.js';

beforeAll(connect);
afterAll(disconnect);
afterEach(() => Service.deleteMany({}));

const service = { slug: 'checkout', name: 'Checkout', tier: 1, ownerTeam: 'commerce' };

describe('write key', () => {
  const app = createApp({ apiKey: 'secret-key', writeRateLimit: 0, logRequests: false });

  it('refuses a change without the key, with 401 UNAUTHORIZED', async () => {
    const res = await request(app).post('/api/services').send(service);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('refuses a wrong key', async () => {
    await request(app).post('/api/services').set('x-api-key', 'secret-kez').send(service).expect(401);
  });

  it('accepts the right key and keeps reads open', async () => {
    await request(app).post('/api/services').set('x-api-key', 'secret-key').send(service).expect(201);
    await request(app).get('/api/services/checkout').expect(200);
  });
});

describe('write rate limit', () => {
  it('also limits attempts with a wrong key', async () => {
    const app = createApp({ apiKey: 'secret-key', writeRateLimit: 2, logRequests: false });
    await request(app).post('/api/services').set('x-api-key', 'guess-1').send(service).expect(401);
    await request(app).post('/api/services').set('x-api-key', 'guess-2').send(service).expect(401);
    await request(app).post('/api/services').set('x-api-key', 'guess-3').send(service).expect(429);
  });


  it('answers 429 RATE_LIMITED past the limit and never limits reads', async () => {
    const app = createApp({ apiKey: '', writeRateLimit: 2, logRequests: false });
    await request(app).delete('/api/services/nope').expect(404);
    await request(app).delete('/api/services/nope').expect(404);
    const third = await request(app).delete('/api/services/nope');
    expect(third.status).toBe(429);
    expect(third.body.error.code).toBe('RATE_LIMITED');
    await request(app).get('/api/health').expect(200);
  });
});

describe('request ids and headers', () => {
  const app = createApp({ apiKey: '', writeRateLimit: 0, logRequests: false });

  it('returns an X-Request-Id, reusing a well-formed incoming one', async () => {
    const fresh = await request(app).get('/api/health');
    expect(fresh.headers['x-request-id']).toMatch(/^[\w-]+$/);
    const reused = await request(app).get('/api/health').set('x-request-id', 'trace-123');
    expect(reused.headers['x-request-id']).toBe('trace-123');
    const unsafe = await request(app).get('/api/health').set('x-request-id', 'bad id!');
    expect(unsafe.headers['x-request-id']).not.toBe('bad id!');
  });

  it('sends security headers and hides the framework', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('refuses a body over 100kb with a clean error', async () => {
    const res = await request(app)
      .post('/api/services')
      .send({ ...service, description: 'x'.repeat(200_000) });
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});
