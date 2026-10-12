import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { ResultSetHeader } from 'mysql2/promise';

import { createApp } from '../../src/app.js';
import { pool } from '../../src/db/pool.js';
import { closeTestDatabase, prepareTestDatabase, resetTables } from '../helpers/db.js';
import { findUserByEmail } from '../../src/repositories/users.js';

const app = createApp();

const CUSTOMER_REGISTRATION = {
  role: 'CUSTOMER',
  fullName: 'Regular Customer',
  email: 'cust@example.com',
  password: 'Passw0rd1',
};

const CATERER_BASE = {
  role: 'CATERER',
  fullName: 'Caterer Owner',
  password: 'Passw0rd1',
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

async function register(data: Record<string, unknown>): Promise<string> {
  const res = await request(app).post('/api/auth/register').send(data);
  if (res.status !== 201) {
    throw new Error(`Registration failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  const setCookie = res.headers['set-cookie'];
  return Array.isArray(setCookie) ? setCookie[0] : (setCookie ?? '');
}

async function createAdminUser(email = 'admin@example.com'): Promise<{ id: number; cookie: string }> {
  // Direct insert to create ADMIN role
  const { hashPassword } = await import('../../src/auth/password.js');
  const hash = await hashPassword('Passw0rd1');
  const [res] = await pool.query<ResultSetHeader>(
    `INSERT INTO users (role, email, password_hash, full_name, status)
     VALUES ('ADMIN', ?, ?, 'Admin User', 'ACTIVE')`,
    [email, hash]
  );
  const adminId = res.insertId;

  // Login to get session cookie
  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email, password: 'Passw0rd1' });
  const setCookie = loginRes.headers['set-cookie'];
  const cookie = Array.isArray(setCookie) ? setCookie[0] : (setCookie ?? '');

  return { id: adminId, cookie };
}

async function createCaterer(
  email: string,
  businessName: string
): Promise<{ id: number; cookie: string }> {
  const cookie = await register({ ...CATERER_BASE, email, businessName });
  const user = await findUserByEmail(email);
  if (!user) throw new Error(`User not found: ${email}`);

  // Populate basic profile details
  await pool.query(
    `UPDATE caterer_profiles
        SET tagline = 'Delicious bites',
            intro = 'Full catering services',
            capacity_min = 50,
            capacity_max = 500,
            price_min_pp = 350,
            price_max_pp = 750
      WHERE user_id = ?`,
    [user.id]
  );

  await pool.query(
    `INSERT INTO caterer_service_areas (caterer_id, city) VALUES (?, 'Mumbai')`,
    [user.id]
  );
  await pool.query(
    `INSERT INTO caterer_cuisines (caterer_id, cuisine) VALUES (?, 'North Indian')`,
    [user.id]
  );

  return { id: user.id, cookie };
}

describe('Admin authorization & RBAC', () => {
  it('rejects anonymous access with 401', async () => {
    const res = await request(app).get('/api/admin/caterers');
    expect(res.status).toBe(401);
  });

  it('forbids customers with 403', async () => {
    const customerCookie = await register(CUSTOMER_REGISTRATION);
    const res = await request(app)
      .get('/api/admin/caterers')
      .set('Cookie', customerCookie);
    expect(res.status).toBe(403);
  });

  it('forbids caterers with 403', async () => {
    const { cookie: catererCookie } = await createCaterer(
      'caterer@example.com',
      'Test Caterer'
    );
    const res = await request(app)
      .get('/api/admin/caterers')
      .set('Cookie', catererCookie);
    expect(res.status).toBe(403);
  });
});

describe('Caterer profile moderation', () => {
  it('lists caterers filtered by moderation status', async () => {
    const { cookie: adminCookie } = await createAdminUser();
    const { id: pendingId } = await createCaterer('pending@example.com', 'Pending Kitchen');
    const { id: approvedId } = await createCaterer('approved@example.com', 'Approved Kitchen');

    // Manually set approvedId to APPROVED
    await pool.query(
      `UPDATE caterer_profiles SET moderation_status = 'APPROVED' WHERE user_id = ?`,
      [approvedId]
    );

    const allRes = await request(app)
      .get('/api/admin/caterers')
      .set('Cookie', adminCookie);
    expect(allRes.status).toBe(200);
    expect(allRes.body.data.length).toBe(2);

    const pendingRes = await request(app)
      .get('/api/admin/caterers?status=PENDING_REVIEW')
      .set('Cookie', adminCookie);
    expect(pendingRes.status).toBe(200);
    expect(pendingRes.body.data.length).toBe(1);
    expect(pendingRes.body.data[0].userId).toBe(pendingId);
    expect(pendingRes.body.data[0].moderationStatus).toBe('PENDING_REVIEW');
  });

  it('approves a pending caterer and records audit history', async () => {
    const { id: adminId, cookie: adminCookie } = await createAdminUser();
    const { id: catererId } = await createCaterer('newcat@example.com', 'New Caterer');

    const approveRes = await request(app)
      .post(`/api/admin/caterers/${catererId}/approve`)
      .set('Cookie', adminCookie)
      .send({ reason: 'Business registration verified.' });

    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.moderationStatus).toBe('APPROVED');

    // Verify history recorded in DB
    const [history] = await pool.query<import('mysql2/promise').RowDataPacket[]>(
      `SELECT * FROM status_history WHERE entity_type = 'CATERER_PROFILE' AND entity_id = ?`,
      [catererId]
    );
    expect(history.length).toBe(1);
    expect(history[0].from_status).toBe('PENDING_REVIEW');
    expect(history[0].to_status).toBe('APPROVED');
    expect(history[0].actor_id).toBe(adminId);
    expect(history[0].reason).toBe('Business registration verified.');

    // Now this caterer must appear in public discovery
    const publicRes = await request(app).get(`/api/caterers/${catererId}`);
    expect(publicRes.status).toBe(200);
    expect(publicRes.body.data.businessName).toBe('New Caterer');
  });

  it('suspends an approved caterer with a reason', async () => {
    const { cookie: adminCookie } = await createAdminUser();
    const { id: catererId } = await createCaterer('badcat@example.com', 'Violating Kitchen');

    // First approve
    await request(app)
      .post(`/api/admin/caterers/${catererId}/approve`)
      .set('Cookie', adminCookie)
      .send({});

    // Then suspend
    const suspendRes = await request(app)
      .post(`/api/admin/caterers/${catererId}/suspend`)
      .set('Cookie', adminCookie)
      .send({ reason: 'Incomplete licensing documents.' });

    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.data.moderationStatus).toBe('SUSPENDED');

    // Suspended caterer must NOT appear in public discovery
    const publicRes = await request(app).get(`/api/caterers/${catererId}`);
    expect(publicRes.status).toBe(404);

    // Reinstate
    const reinstateRes = await request(app)
      .post(`/api/admin/caterers/${catererId}/reinstate`)
      .set('Cookie', adminCookie)
      .send({ reason: 'Licenses provided.' });

    expect(reinstateRes.status).toBe(200);
    expect(reinstateRes.body.data.moderationStatus).toBe('APPROVED');
  });

  it('blocks illegal moderation transitions with 409', async () => {
    const { cookie: adminCookie } = await createAdminUser();
    const { id: catererId } = await createCaterer('cat@example.com', 'Cat Kitchen');

    // Approving twice -> 409
    await request(app)
      .post(`/api/admin/caterers/${catererId}/approve`)
      .set('Cookie', adminCookie)
      .send({});

    const secondApprove = await request(app)
      .post(`/api/admin/caterers/${catererId}/approve`)
      .set('Cookie', adminCookie)
      .send({});

    expect(secondApprove.status).toBe(409);
  });
});

describe('User management & Platform stats', () => {
  it('lists users and allows deactivating/activating accounts', async () => {
    const { id: adminId, cookie: adminCookie } = await createAdminUser();
    await register(CUSTOMER_REGISTRATION);
    const customerUser = await findUserByEmail(CUSTOMER_REGISTRATION.email);
    const customerId = customerUser!.id;

    // List users
    const usersRes = await request(app)
      .get('/api/admin/users')
      .set('Cookie', adminCookie);
    expect(usersRes.status).toBe(200);
    expect(usersRes.body.data.length).toBeGreaterThanOrEqual(2);

    // Deactivate customer
    const deactRes = await request(app)
      .post(`/api/admin/users/${customerId}/deactivate`)
      .set('Cookie', adminCookie);
    expect(deactRes.status).toBe(200);
    expect(deactRes.body.data.status).toBe('DEACTIVATED');

    // Deactivated user cannot login
    const loginFail = await request(app)
      .post('/api/auth/login')
      .send({ email: CUSTOMER_REGISTRATION.email, password: CUSTOMER_REGISTRATION.password });
    expect(loginFail.status).toBe(403);

    // Admin cannot deactivate themselves
    const selfDeact = await request(app)
      .post(`/api/admin/users/${adminId}/deactivate`)
      .set('Cookie', adminCookie);
    expect(selfDeact.status).toBe(409);

    // Reactivate customer
    const reactRes = await request(app)
      .post(`/api/admin/users/${customerId}/activate`)
      .set('Cookie', adminCookie);
    expect(reactRes.status).toBe(200);
    expect(reactRes.body.data.status).toBe('ACTIVE');
  });

  it('returns live platform stats computed from actual database records', async () => {
    const { cookie: adminCookie } = await createAdminUser();
    await register(CUSTOMER_REGISTRATION);
    await createCaterer('cat.stats@example.com', 'Stats Kitchen');

    const statsRes = await request(app)
      .get('/api/admin/stats')
      .set('Cookie', adminCookie);

    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data).toMatchObject({
      users: {
        total: 3,
        customers: 1,
        caterers: 1,
        admins: 1,
      },
      catererModeration: {
        total: 1,
        pendingReview: 1,
        approved: 0,
        suspended: 0,
      },
    });
  });
});
