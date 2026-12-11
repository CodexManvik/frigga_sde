import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { connect, disconnect } from './helpers/db.js';

beforeAll(connect);
afterAll(disconnect);

describe('GET /api/health', () => {
  it('returns 200 with status ok', async () => {
    // Confirms the in-memory database is wired up for later phases.
    expect(mongoose.connection.readyState).toBe(1);

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', database: 'up' });
  });

  it('returns 503 when the database is not connected', async () => {
    await disconnect();
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body.database).toBe('down');
    await connect();
  });
});
