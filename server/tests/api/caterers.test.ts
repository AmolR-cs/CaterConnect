import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';

import { createApp } from '../../src/app.js';
import { pool } from '../../src/db/pool.js';
import { closeTestDatabase, prepareTestDatabase, resetTables } from '../helpers/db.js';
import { findUserByEmail, setUserStatus } from '../../src/repositories/users.js';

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

interface CatererAttributesFixture {
  areas: string[];
  cuisines: string[];
  eventTypes: string[];
  mealTypes: string[];
}

const DEFAULT_ATTRIBUTES: CatererAttributesFixture = {
  areas: ['Mumbai', 'Pune'],
  cuisines: ['North Indian'],
  eventTypes: ['Wedding'],
  mealTypes: ['Vegetarian'],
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

async function userIdFor(email: string): Promise<number> {
  const user = await findUserByEmail(email);
  if (!user) {
    throw new Error(`Test setup error: user ${email} was not created.`);
  }
  return user.id;
}

async function loginAs(email: string): Promise<string> {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email, password: CATERER_REGISTRATION.password });
  if (res.status !== 200) {
    throw new Error(`Login failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  const setCookie = res.headers['set-cookie'];
  return Array.isArray(setCookie) ? setCookie[0] : (setCookie ?? '');
}

/** Registers a caterer via the API, then promotes their profile to a rich approved listing. */
async function createApprovedCaterer(
  email: string,
  businessName: string,
  attributes: CatererAttributesFixture = DEFAULT_ATTRIBUTES,
  baseCity = 'Mumbai'
): Promise<number> {
  await register({ ...CATERER_REGISTRATION, email, businessName, baseCity });
  const id = await userIdFor(email);

  await pool.query<ResultSetHeader>(
    `UPDATE caterer_profiles
        SET moderation_status = 'APPROVED',
            tagline = 'Big-day catering with bold flavours',
            intro = 'A test kitchen used by discovery API tests.',
            price_min_pp = 400,
            price_max_pp = 900,
            advance_notice_days = 7,
            packages = ?
      WHERE user_id = ?`,
    [JSON.stringify([{ name: 'Gold', pricePerPlate: 700, highlights: ['Live counters'] }]), id]
  );

  const junctions: Array<[string, string, string[]]> = [
    ['caterer_service_areas', 'city', attributes.areas],
    ['caterer_cuisines', 'cuisine', attributes.cuisines],
    ['caterer_event_types', 'event_type', attributes.eventTypes],
    ['caterer_meal_types', 'meal_type', attributes.mealTypes],
  ];
  for (const [table, column, values] of junctions) {
    for (const value of values) {
      await pool.query<ResultSetHeader>(
        `INSERT INTO ${table} (caterer_id, ${column}) VALUES (?, ?)`,
        [id, value]
      );
    }
  }
  return id;
}

describe('GET /api/caterers', () => {
  it('lists only approved caterers with active accounts', async () => {
    await createApprovedCaterer('listed@example.com', 'Listed Caterers');

    const pendingEmail = 'pending@example.com';
    await register({ ...CATERER_REGISTRATION, email: pendingEmail, businessName: 'Pending Caterers' });

    const deactivatedId = await createApprovedCaterer('gone@example.com', 'Gone Caterers');
    await setUserStatus(deactivatedId, 'DEACTIVATED');

    const res = await request(app).get('/api/caterers');

    expect(res.status).toBe(200);
    expect(res.body.data.total).toBe(1);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].businessName).toBe('Listed Caterers');
  });

  it('returns public fields only', async () => {
    const id = await createApprovedCaterer('public@example.com', 'Public Caterers');

    const res = await request(app).get('/api/caterers');

    const item = res.body.data.items[0];
    expect(item.id).toBe(id);
    expect(Object.keys(item).sort()).toEqual(
      [
        'advanceNoticeDays',
        'baseCity',
        'businessName',
        'capacityMax',
        'capacityMin',
        'cuisines',
        'eventTypes',
        'id',
        'imagePath',
        'mealTypes',
        'priceMaxPp',
        'priceMinPp',
        'serviceAreas',
        'tagline',
      ].sort()
    );
    const serialized = JSON.stringify(res.body);
    expect(serialized).not.toContain('caterer@example.com');
    expect(serialized).not.toContain('password');
    expect(serialized).not.toContain('moderationStatus');
  });

  it('filters by service area, cuisine, and event type', async () => {
    await createApprovedCaterer('mumbai@example.com', 'Mumbai Caterers');
    await createApprovedCaterer(
      'pune@example.com',
      'Pune Caterers',
      {
        areas: ['Pune', 'Nashik'],
        cuisines: ['Gujarati'],
        eventTypes: ['Housewarming'],
        mealTypes: ['Jain'],
      },
      'Pune'
    );

    const byCity = await request(app).get('/api/caterers').query({ city: 'Mumbai' });
    expect(byCity.body.data.items.map((c: { businessName: string }) => c.businessName)).toEqual([
      'Mumbai Caterers',
    ]);

    const byCuisine = await request(app).get('/api/caterers').query({ cuisine: 'Gujarati' });
    expect(byCuisine.body.data.items.map((c: { businessName: string }) => c.businessName)).toEqual([
      'Pune Caterers',
    ]);

    const byEvent = await request(app).get('/api/caterers').query({ eventType: 'Housewarming' });
    expect(byEvent.body.data.items.map((c: { businessName: string }) => c.businessName)).toEqual([
      'Pune Caterers',
    ]);
  });

  it('matches search against business name and tagline only', async () => {
    await createApprovedCaterer('royal@example.com', 'Royal Mughlai Kitchen');
    await createApprovedCaterer('leaf@example.com', 'Green Leaf Caterers');

    const byName = await request(app).get('/api/caterers').query({ q: 'mughlai' });
    expect(byName.body.data.items.map((c: { businessName: string }) => c.businessName)).toEqual([
      'Royal Mughlai Kitchen',
    ]);

    const noEmailLeak = await request(app).get('/api/caterers').query({ q: 'royal@example.com' });
    expect(noEmailLeak.body.data.items).toHaveLength(0);
  });

  it('escapes LIKE wildcards in search input', async () => {
    await createApprovedCaterer('wild@example.com', 'Star Caterers');

    const res = await request(app).get('/api/caterers').query({ q: '% Caterers' });
    expect(res.body.data.items).toHaveLength(0);
  });

  it('paginates with page and pageSize metadata', async () => {
    for (let i = 1; i <= 5; i += 1) {
      await createApprovedCaterer(`page${i}@example.com`, `Pagination Caterers ${i}`);
    }

    const first = await request(app).get('/api/caterers').query({ page: 1, pageSize: 3 });
    expect(first.body.data).toMatchObject({ total: 5, page: 1, pageSize: 3, pageCount: 2 });
    expect(first.body.data.items).toHaveLength(3);

    const second = await request(app).get('/api/caterers').query({ page: 2, pageSize: 3 });
    expect(second.body.data.items).toHaveLength(2);

    const beyond = await request(app).get('/api/caterers').query({ page: 3, pageSize: 3 });
    expect(beyond.body.data.items).toHaveLength(0);
    expect(beyond.body.data.total).toBe(5);
  });

  it('rejects invalid discovery queries with 400', async () => {
    const cases: Array<[string, Record<string, string>]> = [
      ['page below minimum', { page: '0' }],
      ['non-numeric page', { page: 'abc' }],
      ['pageSize below minimum', { pageSize: '2' }],
      ['pageSize above maximum', { pageSize: '25' }],
      ['unknown city', { city: 'Paris' }],
      ['unknown cuisine', { cuisine: 'Street Food' }],
      ['over-long search', { q: 'x'.repeat(81) }],
    ];

    for (const [name, query] of cases) {
      const res = await request(app).get('/api/caterers').query(query);
      expect(res.status, name).toBe(400);
      expect(res.body.error.code, name).toBe('VALIDATION_ERROR');
    }
  });
});

describe('GET /api/caterers/:id', () => {
  it('returns the full public detail for an approved caterer', async () => {
    const id = await createApprovedCaterer('detail@example.com', 'Detail Caterers');

    const res = await request(app).get(`/api/caterers/${id}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      id,
      businessName: 'Detail Caterers',
      baseCity: 'Mumbai',
      serviceAreas: ['Mumbai', 'Pune'],
      cuisines: ['North Indian'],
      intro: 'A test kitchen used by discovery API tests.',
    });
    expect(res.body.data.packages).toEqual([
      { name: 'Gold', pricePerPlate: 700, highlights: ['Live counters'] },
    ]);
    const serialized = JSON.stringify(res.body);
    expect(serialized).not.toContain('detail@example.com');
    expect(serialized).not.toContain('password');
    expect(serialized).not.toContain('moderationStatus');
  });

  it('returns 404 for unknown, pending, or non-numeric ids', async () => {
    const missing = await request(app).get('/api/caterers/999999');
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('NOT_FOUND');

    await register({ ...CATERER_REGISTRATION, email: 'hidden@example.com', businessName: 'Hidden Caterers' });
    const pendingId = await userIdFor('hidden@example.com');
    const pending = await request(app).get(`/api/caterers/${pendingId}`);
    expect(pending.status).toBe(404);

    const invalid = await request(app).get('/api/caterers/not-a-number');
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /api/caterers/profile', () => {
  it('requires authentication', async () => {
    const res = await request(app).get('/api/caterers/profile');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('forbids customers', async () => {
    const cookie = await register(CUSTOMER_REGISTRATION);

    const res = await request(app).get('/api/caterers/profile').set('Cookie', cookie);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('returns the caterer’s own profile including moderation status', async () => {
    await createApprovedCaterer('own@example.com', 'Own Caterers');
    const cookie = await loginAs('own@example.com');

    const res = await request(app).get('/api/caterers/profile').set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      businessName: 'Own Caterers',
      moderationStatus: 'APPROVED',
    });
    expect(typeof res.body.data.profileCompletion).toBe('number');
  });
});

describe('PUT /api/caterers/profile', () => {
  const VALID_UPDATE = {
    businessName: 'Renamed Caterers',
    tagline: 'Fresh tagline for a fresh kitchen',
    intro: 'Updated introduction text.',
    baseCity: 'Pune',
    serviceAreas: ['Pune', 'Nashik'],
    cuisines: ['Gujarati'],
    eventTypes: ['Housewarming'],
    mealTypes: ['Jain'],
    capacityMin: 20,
    capacityMax: 200,
    priceMinPp: 250,
    priceMaxPp: 600,
    advanceNoticeDays: 3,
    packages: [{ name: 'Silver', pricePerPlate: 300, highlights: ['Gujarati thali'] }],
  };

  it('requires authentication', async () => {
    const res = await request(app).put('/api/caterers/profile').send(VALID_UPDATE);
    expect(res.status).toBe(401);
  });

  it('forbids customers', async () => {
    const cookie = await register(CUSTOMER_REGISTRATION);

    const res = await request(app).put('/api/caterers/profile').set('Cookie', cookie).send(VALID_UPDATE);
    expect(res.status).toBe(403);
  });

  it('updates the profile and replaces attributes transactionally', async () => {
    await createApprovedCaterer('update@example.com', 'Update Caterers');
    const cookie = await loginAs('update@example.com');

    const res = await request(app).put('/api/caterers/profile').set('Cookie', cookie).send(VALID_UPDATE);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      businessName: 'Renamed Caterers',
      baseCity: 'Pune',
      serviceAreas: ['Nashik', 'Pune'],
      cuisines: ['Gujarati'],
      moderationStatus: 'APPROVED',
    });

    const publicView = await request(app).get('/api/caterers');
    const updated = publicView.body.data.items.find(
      (c: { businessName: string }) => c.businessName === 'Renamed Caterers'
    );
    expect(updated).toBeDefined();
    expect(updated.serviceAreas).toEqual(['Nashik', 'Pune']);

    const rows = await pool.query<RowDataPacket[]>(
      'SELECT city FROM caterer_service_areas WHERE caterer_id = ?',
      [await userIdFor('update@example.com')]
    );
    expect(rows[0].map((row) => row.city).sort()).toEqual(['Nashik', 'Pune']);
  });

  it('never changes moderation status', async () => {
    const approvedId = await createApprovedCaterer('keep-approved@example.com', 'Keep Approved Caterers');
    const approvedCookie = await loginAs('keep-approved@example.com');

    await request(app).put('/api/caterers/profile').set('Cookie', approvedCookie).send(VALID_UPDATE);
    const [approvedRows] = await pool.query<RowDataPacket[]>(
      'SELECT moderation_status FROM caterer_profiles WHERE user_id = ?',
      [approvedId]
    );
    expect(approvedRows[0].moderation_status).toBe('APPROVED');

    await register({ ...CATERER_REGISTRATION, email: 'keep-pending@example.com', businessName: 'Keep Pending Caterers' });
    const pendingCookie = await loginAs('keep-pending@example.com');
    const pendingId = await userIdFor('keep-pending@example.com');

    const res = await request(app).put('/api/caterers/profile').set('Cookie', pendingCookie).send(VALID_UPDATE);
    expect(res.status).toBe(200);
    expect(res.body.data.moderationStatus).toBe('PENDING_REVIEW');

    const [pendingRows] = await pool.query<RowDataPacket[]>(
      'SELECT moderation_status FROM caterer_profiles WHERE user_id = ?',
      [pendingId]
    );
    expect(pendingRows[0].moderation_status).toBe('PENDING_REVIEW');
  });

  it('rejects invalid and inconsistent payloads with 400', async () => {
    await createApprovedCaterer('validate@example.com', 'Validate Caterers');
    const cookie = await loginAs('validate@example.com');

    const missingName = await request(app)
      .put('/api/caterers/profile')
      .set('Cookie', cookie)
      .send({ ...VALID_UPDATE, businessName: '' });
    expect(missingName.status).toBe(400);
    expect(missingName.body.error.code).toBe('VALIDATION_ERROR');
    const fields = missingName.body.error.details.fieldErrors as Record<string, string[]>;
    expect(fields.businessName).toBeDefined();

    const invertedCapacity = await request(app)
      .put('/api/caterers/profile')
      .set('Cookie', cookie)
      .send({ ...VALID_UPDATE, capacityMin: 300, capacityMax: 100 });
    expect(invertedCapacity.status).toBe(400);
    const capacityFields = invertedCapacity.body.error.details.fieldErrors as Record<string, string[]>;
    expect(capacityFields.capacityMax).toBeDefined();

    const invertedPrice = await request(app)
      .put('/api/caterers/profile')
      .set('Cookie', cookie)
      .send({ ...VALID_UPDATE, priceMinPp: 900, priceMaxPp: 400 });
    expect(invertedPrice.status).toBe(400);
    const priceFields = invertedPrice.body.error.details.fieldErrors as Record<string, string[]>;
    expect(priceFields.priceMaxPp).toBeDefined();
  });
});

describe('Phase 8A: Caterer Onboarding, Incomplete States & Moderation Lifecycle', () => {
  it('initializes newly registered caterers with null capacity and honest profile checklist', async () => {
    const email = 'new-chef@example.com';
    const cookie = await register({
      ...CATERER_REGISTRATION,
      email,
      businessName: 'New Chef Catering',
      baseCity: 'Nashik',
    });

    const res = await request(app).get('/api/caterers/profile').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.businessName).toBe('New Chef Catering');
    expect(res.body.data.baseCity).toBe('Nashik');
    expect(res.body.data.capacityMin).toBeNull();
    expect(res.body.data.capacityMax).toBeNull();
    expect(res.body.data.moderationStatus).toBe('PENDING_REVIEW');
    expect(res.body.data.profileCompletion).toBeLessThan(100);

    const checklist = res.body.data.profileChecklist;
    expect(Array.isArray(checklist)).toBe(true);
    expect(checklist).toHaveLength(9);

    const tagline = checklist.find((item: { key: string }) => item.key === 'tagline');
    const capacity = checklist.find((item: { key: string }) => item.key === 'capacity');
    const pricing = checklist.find((item: { key: string }) => item.key === 'pricing');
    const packages = checklist.find((item: { key: string }) => item.key === 'packages');

    expect(tagline?.completed).toBe(false);
    expect(capacity?.completed).toBe(false);
    expect(pricing?.completed).toBe(false);
    expect(packages?.completed).toBe(false);
  });

  it('makes approved caterers discoverable by their base city even without explicit service areas', async () => {
    const email = 'nashik-direct@example.com';
    await register({
      ...CATERER_REGISTRATION,
      email,
      businessName: 'Nashik Direct Caterers',
      baseCity: 'Nashik',
    });
    const id = await userIdFor(email);

    // Approve the caterer with no entries in caterer_service_areas
    await pool.query(
      `UPDATE caterer_profiles
          SET moderation_status = 'APPROVED',
              tagline = 'Fresh local food',
              intro = 'Direct from farm to feast.',
              price_min_pp = 350,
              price_max_pp = 750,
              capacity_min = 50,
              capacity_max = 500
        WHERE user_id = ?`,
      [id]
    );

    const searchRes = await request(app).get('/api/caterers').query({ city: 'Nashik' });
    expect(searchRes.status).toBe(200);
    const names = searchRes.body.data.items.map((c: { businessName: string }) => c.businessName);
    expect(names).toContain('Nashik Direct Caterers');
  });

  describe('Image upload and management (POST & DELETE /api/caterers/profile/image)', () => {
    const VALID_PNG_BASE64 =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    it('requires caterer authentication', async () => {
      const res = await request(app)
        .post('/api/caterers/profile/image')
        .send({ image: VALID_PNG_BASE64 });
      expect(res.status).toBe(401);

      const custCookie = await register(CUSTOMER_REGISTRATION);
      const custRes = await request(app)
        .post('/api/caterers/profile/image')
        .set('Cookie', custCookie)
        .send({ image: VALID_PNG_BASE64 });
      expect(custRes.status).toBe(403);
    });

    it('uploads valid image, persists to profile, and supports deletion', async () => {
      const email = 'photochef@example.com';
      const cookie = await register({
        ...CATERER_REGISTRATION,
        email,
        businessName: 'Photo Chef Catering',
      });

      // 1. Upload valid PNG
      const uploadRes = await request(app)
        .post('/api/caterers/profile/image')
        .set('Cookie', cookie)
        .send({ image: VALID_PNG_BASE64 });

      expect(uploadRes.status).toBe(201);
      expect(uploadRes.body.data.imagePath).toMatch(/^\/uploads\/caterers\/caterer-\d+-\d+-[a-f0-9]+\.png$/);

      // Verify profile reflection
      const profileRes = await request(app).get('/api/caterers/profile').set('Cookie', cookie);
      expect(profileRes.body.data.imagePath).toBe(uploadRes.body.data.imagePath);

      // 2. Delete the image
      const deleteRes = await request(app)
        .delete('/api/caterers/profile/image')
        .set('Cookie', cookie);
      expect(deleteRes.status).toBe(200);
      expect(deleteRes.body.data.ok).toBe(true);

      // Verify deletion in profile
      const afterDeleteRes = await request(app).get('/api/caterers/profile').set('Cookie', cookie);
      expect(afterDeleteRes.body.data.imagePath).toBeNull();
    });

    it('rejects invalid or non-image payloads with 400', async () => {
      const email = 'securitytest@example.com';
      const cookie = await register({
        ...CATERER_REGISTRATION,
        email,
        businessName: 'Security Test Catering',
      });

      // Disguised script in base64
      const invalidData = 'data:image/png;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==';
      const res = await request(app)
        .post('/api/caterers/profile/image')
        .set('Cookie', cookie)
        .send({ image: invalidData });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Suspension reason & resubmission workflow (POST /api/caterers/profile/resubmit)', () => {
    it('surfaces moderation reason when suspended and transitions back to PENDING_REVIEW on resubmit', async () => {
      const email = 'resubmit-chef@example.com';
      const cookie = await register({
        ...CATERER_REGISTRATION,
        email,
        businessName: 'Resubmit Chef Catering',
      });
      const id = await userIdFor(email);

      // Suspend with audit history
      await pool.query(
        `UPDATE caterer_profiles SET moderation_status = 'SUSPENDED' WHERE user_id = ?`,
        [id]
      );
      await pool.query(
        `INSERT INTO status_history (entity_type, entity_id, from_status, to_status, actor_id, reason)
         VALUES ('CATERER_PROFILE', ?, 'PENDING_REVIEW', 'SUSPENDED', ?, 'Missing food safety certification')`,
        [id, id]
      );

      // Verify profile shows suspension and reason
      const suspendedRes = await request(app).get('/api/caterers/profile').set('Cookie', cookie);
      expect(suspendedRes.status).toBe(200);
      expect(suspendedRes.body.data.moderationStatus).toBe('SUSPENDED');
      expect(suspendedRes.body.data.moderationReason).toBe('Missing food safety certification');

      // Resubmit profile
      const resubmitRes = await request(app)
        .post('/api/caterers/profile/resubmit')
        .set('Cookie', cookie);
      expect(resubmitRes.status).toBe(200);
      expect(resubmitRes.body.data.moderationStatus).toBe('PENDING_REVIEW');

      // Subsequent resubmit attempt returns 409 Conflict
      const secondResubmit = await request(app)
        .post('/api/caterers/profile/resubmit')
        .set('Cookie', cookie);
      expect(secondResubmit.status).toBe(409);
    });
  });
});
