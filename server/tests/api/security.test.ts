import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';

import { createApp } from '../../src/app.js';
import { closeTestDatabase, prepareTestDatabase } from '../helpers/db.js';

const app = createApp();

beforeAll(async () => {
  await prepareTestDatabase();
});

afterAll(async () => {
  await closeTestDatabase();
});

describe('security headers', () => {
  it('sets hardening headers on API responses', async () => {
    const res = await request(app).get('/api/auth/me');

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
    expect(res.headers['referrer-policy']).toBe('no-referrer');
  });
});

describe('login rate limit', () => {
  it('returns 429 with RATE_LIMITED after 20 attempts from one IP', async () => {
    const attempt = () =>
      request(app)
        .post('/api/auth/login')
        .send({ email: 'nobody@example.com', password: 'Passw0rd1' });

    for (let i = 0; i < 20; i += 1) {
      const res = await attempt();
      expect(res.status).toBe(401);
    }

    const blocked = await attempt();
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
    expect(blocked.body.error.message).toMatch(/too many sign-in attempts/i);
  }, 30_000);
});
