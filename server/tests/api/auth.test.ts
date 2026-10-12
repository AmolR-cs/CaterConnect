import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';

import type { RowDataPacket } from 'mysql2/promise';

import { createApp } from '../../src/app.js';
import { closeTestDatabase, prepareTestDatabase, resetTables } from '../helpers/db.js';
import { setUserStatus } from '../../src/repositories/users.js';

const app = createApp();

const CUSTOMER_REGISTRATION = {
  role: 'CUSTOMER',
  fullName: 'Test Customer',
  email: 'customer@example.com',
  password: 'Passw0rd1',
};

const CATERER_REGISTRATION = {
  role: 'CATERER',
  fullName: 'Test Caterer',
  email: 'caterer@example.com',
  password: 'Passw0rd1',
  businessName: 'Test Caterers',
  baseCity: 'Mumbai',
};

beforeAll(async () => {
  await prepareTestDatabase();
});

afterEach(async () => {
  await resetTables();
});

afterAll(async () => {
  await closeTestDatabase();
});

describe('POST /api/auth/register', () => {
  it('registers a customer and sets a session cookie', async () => {
    const res = await request(app).post('/api/auth/register').send(CUSTOMER_REGISTRATION);

    expect(res.status).toBe(201);
    expect(res.body.data.user).toMatchObject({
      role: 'CUSTOMER',
      email: 'customer@example.com',
      fullName: 'Test Customer',
    });
    expect(res.body.data.user.password).toBeUndefined();
    const cookie = res.headers['set-cookie'][0] as string;
    expect(cookie).toContain('cc_session=');
    expect(cookie).toContain('HttpOnly');
  });

  it('registers a caterer with business details and creates their profile', async () => {
    const res = await request(app).post('/api/auth/register').send(CATERER_REGISTRATION);

    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('CATERER');
  });

  it('rejects a caterer registration without a business name', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...CATERER_REGISTRATION, businessName: undefined });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const fields = res.body.error.details.fieldErrors as Record<string, string[] | undefined>;
    expect(fields.businessName).toBeDefined();
  });

  it('rejects a weak password', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...CUSTOMER_REGISTRATION, password: 'short1' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a duplicate email address', async () => {
    await request(app).post('/api/auth/register').send(CUSTOMER_REGISTRATION);
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...CUSTOMER_REGISTRATION, fullName: 'Second Person' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with valid credentials', async () => {
    await request(app).post('/api/auth/register').send(CUSTOMER_REGISTRATION);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: CUSTOMER_REGISTRATION.email, password: CUSTOMER_REGISTRATION.password });

    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(CUSTOMER_REGISTRATION.email);
    expect(res.headers['set-cookie'][0]).toContain('cc_session=');
  });

  it('rejects a wrong password without revealing the account exists', async () => {
    await request(app).post('/api/auth/register').send(CUSTOMER_REGISTRATION);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: CUSTOMER_REGISTRATION.email, password: 'WrongPass9' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(res.body.error.message).toBe('Invalid email or password.');
  });

  it('gives the same response for an unknown email as for a wrong password', async () => {
    await request(app).post('/api/auth/register').send(CUSTOMER_REGISTRATION);

    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'WrongPass9' });
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: CUSTOMER_REGISTRATION.email, password: 'WrongPass9' });

    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.body.error.code).toBe(wrongPassword.body.error.code);
    expect(unknownEmail.body.error.message).toBe(wrongPassword.body.error.message);
  });

  it('rejects login for a deactivated account', async () => {
    const registered = await request(app).post('/api/auth/register').send(CUSTOMER_REGISTRATION);
    const userId = (registered.body.data.user as { id: number }).id;
    await setUserStatus(userId, 'DEACTIVATED');

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: CUSTOMER_REGISTRATION.email, password: CUSTOMER_REGISTRATION.password });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ACCOUNT_DEACTIVATED');
  });
});

describe('GET /api/auth/me', () => {
  it('returns the signed-in user for a valid session cookie', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send(CUSTOMER_REGISTRATION);

    const res = await agent.get('/api/auth/me');

    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(CUSTOMER_REGISTRATION.email);
  });

  it('rejects an anonymous request', async () => {
    const res = await request(app).get('/api/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects a session for a user deactivated after sign-in', async () => {
    const agent = request.agent(app);
    const registered = await agent.post('/api/auth/register').send(CUSTOMER_REGISTRATION);
    const userId = (registered.body.data.user as { id: number }).id;
    await setUserStatus(userId, 'DEACTIVATED');

    const res = await agent.get('/api/auth/me');

    expect(res.status).toBe(401);
  });
});

describe('POST /api/auth/logout', () => {
  it('clears the session cookie', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send(CUSTOMER_REGISTRATION);

    const logoutRes = await agent.post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);

    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(401);
  });
});

describe('email normalisation', () => {
  it('treats emails case-insensitively for login and duplicates', async () => {
    await request(app).post('/api/auth/register').send(CUSTOMER_REGISTRATION);

    const duplicate = await request(app)
      .post('/api/auth/register')
      .send({ ...CUSTOMER_REGISTRATION, email: CUSTOMER_REGISTRATION.email.toUpperCase() });
    expect(duplicate.status).toBe(409);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: CUSTOMER_REGISTRATION.email.toUpperCase(), password: CUSTOMER_REGISTRATION.password });
    expect(res.status).toBe(200);
  });
});

describe('registered profiles', () => {
  it('stores a customer profile row', async () => {
    await request(app).post('/api/auth/register').send(CUSTOMER_REGISTRATION);

    const { pool } = await import('../../src/db/pool.js');
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT u.role, cp.city FROM users u
       JOIN customer_profiles cp ON cp.user_id = u.id
       WHERE u.email = ?`,
      [CUSTOMER_REGISTRATION.email]
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].role).toBe('CUSTOMER');
  });
});
