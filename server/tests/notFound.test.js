import request from 'supertest';
import app from '../src/app.js';
import { connect, disconnect } from './helpers/db.js';

beforeAll(connect);
afterAll(disconnect);

describe('unknown route', () => {
  it('returns 404 in the standard error shape', async () => {
    const res = await request(app).get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: expect.any(String),
        details: [],
      },
    });
  });
});
