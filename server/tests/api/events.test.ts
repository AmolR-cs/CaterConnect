import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { ResultSetHeader } from 'mysql2/promise';

import { createApp } from '../../src/app.js';
import { pool } from '../../src/db/pool.js';
import { closeTestDatabase, prepareTestDatabase, resetTables } from '../helpers/db.js';
import { findUserByEmail, setUserStatus } from '../../src/repositories/users.js';

const app = createApp();

const CUSTOMER = {
  role: 'CUSTOMER',
  fullName: 'Wizard Customer',
  email: 'wizard.customer@example.com',
  password: 'Passw0rd1',
};

const OTHER_CUSTOMER = {
  ...CUSTOMER,
  fullName: 'Other Customer',
  email: 'other.customer@example.com',
};

const CATERER_BASE = {
  role: 'CATERER',
  fullName: 'Event Caterer',
  password: 'Passw0rd1',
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

/** Local YYYY-MM-DD calendar date `days` from today (API date math uses the real clock). */
function futureDate(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** A complete, engine-friendly event: ppb = ₹1,000, Mumbai, 30 days out. */
function fullEventPayload(): Record<string, unknown> {
  return {
    eventType: 'Wedding',
    eventDate: futureDate(30),
    city: 'Mumbai',
    guestCount: 100,
    cuisine: 'North Indian',
    mealType: 'Vegetarian',
    maxBudget: 100_000,
  };
}

interface CatererFixture {
  baseCity?: string;
  capacityMin?: number;
  capacityMax?: number;
  priceMinPp?: number | null;
  priceMaxPp?: number | null;
  noticeDays?: number | null;
  tagline?: string | null;
  intro?: string | null;
  imagePath?: string | null;
  packages?: boolean;
  areas?: string[];
  cuisines?: string[];
  eventTypes?: string[];
  mealTypes?: string[];
  moderationStatus?: 'PENDING_REVIEW' | 'APPROVED' | 'SUSPENDED';
  userStatus?: 'ACTIVE' | 'DEACTIVATED';
}

/** Registers a caterer and enriches the profile directly in SQL (demo data path). */
async function createCaterer(
  email: string,
  businessName: string,
  fixture: CatererFixture = {}
): Promise<number> {
  const {
    baseCity = 'Mumbai',
    capacityMin = 50,
    capacityMax = 200,
    priceMinPp = 400,
    priceMaxPp = 900,
    noticeDays = 5,
    tagline = 'Big-day catering with bold flavours',
    intro = 'A test kitchen used by the events API tests.',
    imagePath = '/images/test-caterer.jpg',
    packages = true,
    areas = ['Mumbai', 'Pune'],
    cuisines = ['North Indian'],
    eventTypes = ['Wedding'],
    mealTypes = ['Vegetarian'],
    moderationStatus = 'APPROVED',
    userStatus = 'ACTIVE',
  } = fixture;

  await register({ ...CATERER_BASE, email, businessName, baseCity });
  const id = await userIdFor(email);

  await pool.query<ResultSetHeader>(
    `UPDATE caterer_profiles
        SET moderation_status = ?, tagline = ?, intro = ?, image_path = ?,
            capacity_min = ?, capacity_max = ?, price_min_pp = ?, price_max_pp = ?,
            advance_notice_days = ?, packages = ?
      WHERE user_id = ?`,
    [
      moderationStatus,
      tagline,
      intro,
      imagePath,
      capacityMin,
      capacityMax,
      priceMinPp,
      priceMaxPp,
      noticeDays,
      packages ? JSON.stringify([{ name: 'Gold', pricePerPlate: 700, highlights: ['Live counters'] }]) : null,
      id,
    ]
  );

  const junctions: Array<[string, string, string[]]> = [
    ['caterer_service_areas', 'city', areas],
    ['caterer_cuisines', 'cuisine', cuisines],
    ['caterer_event_types', 'event_type', eventTypes],
    ['caterer_meal_types', 'meal_type', mealTypes],
  ];
  for (const [table, column, values] of junctions) {
    for (const value of values) {
      await pool.query<ResultSetHeader>(`INSERT INTO ${table} (caterer_id, ${column}) VALUES (?, ?)`, [
        id,
        value,
      ]);
    }
  }

  if (userStatus === 'DEACTIVATED') {
    await setUserStatus(id, 'DEACTIVATED');
  }
  return id;
}

async function createEvent(
  cookie: string,
  payload: Record<string, unknown>
): Promise<{ id: number; body: Record<string, unknown> }> {
  const res = await request(app).post('/api/events').set('Cookie', cookie).send(payload);
  expect(res.status).toBe(201);
  return { id: res.body.data.id as number, body: res.body.data as Record<string, unknown> };
}

async function activateEvent(cookie: string, payload: Record<string, unknown> = fullEventPayload()): Promise<number> {
  const { id } = await createEvent(cookie, { ...payload, status: 'ACTIVE' });
  return id;
}

describe('events API authorization', () => {
  it('rejects anonymous access on every events route', async () => {
    const list = await request(app).get('/api/events');
    expect(list.status).toBe(401);
    expect(list.body.error.code).toBe('UNAUTHENTICATED');

    const create = await request(app).post('/api/events').send({});
    expect(create.status).toBe(401);
  });

  it('allows caterers to access events routes as part of their customer workspace (P1 approved change)', async () => {
    // Priority 1 decision: caterers can browse the marketplace and submit enquiries as customers.
    // Events routes are allowed for CATERER role — they are no longer customer-only.
    const cookie = await register({ ...CATERER_BASE, email: 'caterer.rbac@example.com', businessName: 'RBAC Caterers', baseCity: 'Mumbai' });

    const list = await request(app).get('/api/events').set('Cookie', cookie);
    expect(list.status).toBe(200);

    const create = await request(app).post('/api/events').set('Cookie', cookie).send(fullEventPayload());
    // 201 created (customer_profiles row is auto-provisioned for caterer users)
    expect(create.status).toBe(201);
  });

  it('hides another customer\u2019s event behind 404 on read, update, delete, and recommendations', async () => {
    const owner = await register(CUSTOMER);
    const stranger = await register(OTHER_CUSTOMER);
    const { id } = await createEvent(owner, fullEventPayload());

    for (const action of [
      request(app).get(`/api/events/${id}`).set('Cookie', stranger),
      request(app).put(`/api/events/${id}`).set('Cookie', stranger).send({ city: 'Pune' }),
      request(app).delete(`/api/events/${id}`).set('Cookie', stranger),
      request(app).get(`/api/events/${id}/recommendations`).set('Cookie', stranger),
    ]) {
      const res = await action;
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    }
  });
});

describe('POST /api/events (create)', () => {
  it('creates a partial draft from a partial payload', async () => {
    const cookie = await register(CUSTOMER);
    const { body } = await createEvent(cookie, { eventType: 'Wedding', city: 'Mumbai' });

    expect(body.status).toBe('DRAFT');
    expect(body.isComplete).toBe(false);
    expect(body.eventType).toBe('Wedding');
    expect(body.city).toBe('Mumbai');
    expect(body.eventDate).toBeNull();
    expect(body.guestCount).toBeNull();
  });

  it('creates an empty draft from an empty payload', async () => {
    const cookie = await register(CUSTOMER);
    const { body } = await createEvent(cookie, {});
    expect(body.status).toBe('DRAFT');
    expect(body.isComplete).toBe(false);
  });

  it('stores a full payload as a resumable, complete draft by default', async () => {
    const cookie = await register(CUSTOMER);
    const payload = fullEventPayload();
    const { body } = await createEvent(cookie, { ...payload, additionalNotes: 'Jain menu for 10 guests' });

    expect(body.status).toBe('DRAFT');
    expect(body.isComplete).toBe(true);
    expect(body.eventDate).toBe(payload.eventDate);
    expect(body.guestCount).toBe(100);
    expect(body.maxBudget).toBe(100_000);
    expect(body.additionalNotes).toBe('Jain menu for 10 guests');
    expect(typeof body.createdAt).toBe('string');
    expect(typeof body.updatedAt).toBe('string');
  });

  it('creates straight as ACTIVE when the payload is complete', async () => {
    const cookie = await register(CUSTOMER);
    const { body } = await createEvent(cookie, { ...fullEventPayload(), status: 'ACTIVE' });
    expect(body.status).toBe('ACTIVE');
    expect(body.isComplete).toBe(true);
  });

  it('rejects create-as-ACTIVE when requirements are missing', async () => {
    const cookie = await register(CUSTOMER);
    const res = await request(app)
      .post('/api/events')
      .set('Cookie', cookie)
      .send({ eventType: 'Wedding', city: 'Mumbai', status: 'ACTIVE' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    for (const field of ['eventDate', 'guestCount', 'cuisine', 'mealType', 'maxBudget']) {
      expect(res.body.error.details.fieldErrors[field]).toBeDefined();
    }
  });

  it('rejects create-as-ARCHIVED', async () => {
    const cookie = await register(CUSTOMER);
    const res = await request(app)
      .post('/api/events')
      .set('Cookie', cookie)
      .send({ ...fullEventPayload(), status: 'ARCHIVED' });

    expect(res.status).toBe(400);
    expect(res.body.error.details.fieldErrors.status).toEqual([
      'An event cannot be created as archived.',
    ]);
  });

  it('rejects past dates with a field error on eventDate', async () => {
    const cookie = await register(CUSTOMER);
    const res = await request(app)
      .post('/api/events')
      .set('Cookie', cookie)
      .send({ ...fullEventPayload(), eventDate: futureDate(-1) });

    expect(res.status).toBe(400);
    expect(res.body.error.details.fieldErrors.eventDate).toEqual(['Choose a date from today onwards']);
  });

  it('rejects dates beyond the 730-day window', async () => {
    const cookie = await register(CUSTOMER);
    const res = await request(app)
      .post('/api/events')
      .set('Cookie', cookie)
      .send({ ...fullEventPayload(), eventDate: futureDate(731) });

    expect(res.status).toBe(400);
    expect(res.body.error.details.fieldErrors.eventDate).toEqual([
      'Choose a date within the next 730 days',
    ]);
  });

  it('rejects impossible calendar dates', async () => {
    const cookie = await register(CUSTOMER);
    const res = await request(app)
      .post('/api/events')
      .set('Cookie', cookie)
      .send({ ...fullEventPayload(), eventDate: '2026-02-30' });

    expect(res.status).toBe(400);
    expect(res.body.error.details.fieldErrors.eventDate).toBeDefined();
  });

  it('rejects out-of-range guests, tiny budgets, and unknown enum values', async () => {
    const cookie = await register(CUSTOMER);

    const guestsLow = await request(app).post('/api/events').set('Cookie', cookie).send({ ...fullEventPayload(), guestCount: 9 });
    expect(guestsLow.status).toBe(400);
    expect(guestsLow.body.error.details.fieldErrors.guestCount).toBeDefined();

    const guestsHigh = await request(app).post('/api/events').set('Cookie', cookie).send({ ...fullEventPayload(), guestCount: 5001 });
    expect(guestsHigh.status).toBe(400);
    expect(guestsHigh.body.error.details.fieldErrors.guestCount).toBeDefined();

    const budget = await request(app).post('/api/events').set('Cookie', cookie).send({ ...fullEventPayload(), maxBudget: 500 });
    expect(budget.status).toBe(400);
    expect(budget.body.error.details.fieldErrors.maxBudget).toBeDefined();

    const city = await request(app).post('/api/events').set('Cookie', cookie).send({ ...fullEventPayload(), city: 'Atlantis' });
    expect(city.status).toBe(400);
    expect(city.body.error.details.fieldErrors.city).toBeDefined();

    const cuisine = await request(app).post('/api/events').set('Cookie', cookie).send({ ...fullEventPayload(), cuisine: 'Martian' });
    expect(cuisine.status).toBe(400);
    expect(cuisine.body.error.details.fieldErrors.cuisine).toBeDefined();
  });
});

describe('GET /api/events (list and read)', () => {
  it('lists only the signed-in customer\u2019s events, newest first', async () => {
    const owner = await register(CUSTOMER);
    const stranger = await register(OTHER_CUSTOMER);
    const first = await createEvent(owner, { eventType: 'Wedding' });
    const second = await createEvent(owner, { eventType: 'Birthday Party' });
    await createEvent(stranger, { eventType: 'Corporate Event' });

    const res = await request(app).get('/api/events').set('Cookie', owner);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    const ids = res.body.data.map((event: { id: number }) => event.id);
    expect(ids).toEqual([second.id, first.id]);
  });

  it('filters the list by status and validates the status value', async () => {
    const cookie = await register(CUSTOMER);
    await createEvent(cookie, { eventType: 'Wedding' });
    await activateEvent(cookie);

    const drafts = await request(app).get('/api/events?status=DRAFT').set('Cookie', cookie);
    expect(drafts.body.data).toHaveLength(1);
    expect(drafts.body.data[0].status).toBe('DRAFT');

    const active = await request(app).get('/api/events?status=ACTIVE').set('Cookie', cookie);
    expect(active.body.data).toHaveLength(1);
    expect(active.body.data[0].status).toBe('ACTIVE');

    const bogus = await request(app).get('/api/events?status=BOGUS').set('Cookie', cookie);
    expect(bogus.status).toBe(400);
    expect(bogus.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns the persisted event with a YYYY-MM-DD date string', async () => {
    const cookie = await register(CUSTOMER);
    const payload = fullEventPayload();
    const { id } = await createEvent(cookie, payload);

    const res = await request(app).get(`/api/events/${id}`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(id);
    expect(res.body.data.eventDate).toBe(payload.eventDate);
    expect(res.body.data.eventDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(res.body.data.isComplete).toBe(true);
  });

  it('rejects malformed and non-positive id parameters', async () => {
    const cookie = await register(CUSTOMER);
    const abc = await request(app).get('/api/events/abc').set('Cookie', cookie);
    expect(abc.status).toBe(400);
    expect(abc.body.error.details.id).toEqual(['Event id must be a positive integer.']);

    const zero = await request(app).get('/api/events/0').set('Cookie', cookie);
    expect(zero.status).toBe(400);
  });
});

describe('PUT /api/events/:id (update, resume, transitions)', () => {
  it('resumes a draft: partial edits keep other fields and null clears', async () => {
    const cookie = await register(CUSTOMER);
    const { id } = await createEvent(cookie, { eventType: 'Wedding', city: 'Mumbai' });

    const step = await request(app)
      .put(`/api/events/${id}`)
      .set('Cookie', cookie)
      .send({ guestCount: 120, cuisine: 'North Indian' });
    expect(step.status).toBe(200);
    expect(step.body.data.eventType).toBe('Wedding');
    expect(step.body.data.guestCount).toBe(120);
    expect(step.body.data.isComplete).toBe(false);

    const cleared = await request(app)
      .put(`/api/events/${id}`)
      .set('Cookie', cookie)
      .send({ city: null });
    expect(cleared.status).toBe(200);
    expect(cleared.body.data.city).toBeNull();
    expect(cleared.body.data.eventType).toBe('Wedding');
  });

  it('keeps a draft a draft when the update omits status', async () => {
    const cookie = await register(CUSTOMER);
    const { id } = await createEvent(cookie, fullEventPayload());
    const res = await request(app).put(`/api/events/${id}`).set('Cookie', cookie).send({ maxBudget: 150_000 });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('DRAFT');
  });

  it('activates a complete draft and then refuses to return it to draft', async () => {
    const cookie = await register(CUSTOMER);
    const { id } = await createEvent(cookie, fullEventPayload());

    const activated = await request(app).put(`/api/events/${id}`).set('Cookie', cookie).send({ status: 'ACTIVE' });
    expect(activated.status).toBe(200);
    expect(activated.body.data.status).toBe('ACTIVE');

    const regression = await request(app).put(`/api/events/${id}`).set('Cookie', cookie).send({ status: 'DRAFT' });
    expect(regression.status).toBe(409);
    expect(regression.body.error.code).toBe('CONFLICT');
    expect(regression.body.error.message).toBe('An event cannot return to draft once it has been activated.');
  });

  it('rejects activation while requirements are missing', async () => {
    const cookie = await register(CUSTOMER);
    const { id } = await createEvent(cookie, { eventType: 'Wedding' });

    const res = await request(app).put(`/api/events/${id}`).set('Cookie', cookie).send({ status: 'ACTIVE' });
    expect(res.status).toBe(400);
    expect(res.body.error.details.fieldErrors.eventDate).toBeDefined();
    expect(res.body.error.details.fieldErrors.maxBudget).toBeDefined();
  });

  it('re-validates the full requirement set on every edit while ACTIVE', async () => {
    const cookie = await register(CUSTOMER);
    const id = await activateEvent(cookie);

    const cleared = await request(app).put(`/api/events/${id}`).set('Cookie', cookie).send({ city: null });
    expect(cleared.status).toBe(400);
    expect(cleared.body.error.details.fieldErrors.city).toBeDefined();

    const stillActive = await request(app).get(`/api/events/${id}`).set('Cookie', cookie);
    expect(stillActive.body.data.city).toBe('Mumbai');
  });

  it('archives ACTIVE and DRAFT events; archived events are frozen', async () => {
    const cookie = await register(CUSTOMER);
    const activeId = await activateEvent(cookie);
    const draft = await createEvent(cookie, { eventType: 'Birthday Party' });

    const archiveActive = await request(app).put(`/api/events/${activeId}`).set('Cookie', cookie).send({ status: 'ARCHIVED' });
    expect(archiveActive.status).toBe(200);
    expect(archiveActive.body.data.status).toBe('ARCHIVED');

    const archiveDraft = await request(app).put(`/api/events/${draft.id}`).set('Cookie', cookie).send({ status: 'ARCHIVED' });
    expect(archiveDraft.status).toBe(200);
    expect(archiveDraft.body.data.status).toBe('ARCHIVED');

    const edit = await request(app).put(`/api/events/${activeId}`).set('Cookie', cookie).send({ maxBudget: 200_000 });
    expect(edit.status).toBe(409);
    expect(edit.body.error.message).toBe('Archived events can no longer be edited.');
  });

  it('rejects an update with a past event date', async () => {
    const cookie = await register(CUSTOMER);
    const { id } = await createEvent(cookie, fullEventPayload());
    const res = await request(app).put(`/api/events/${id}`).set('Cookie', cookie).send({ eventDate: futureDate(-2) });
    expect(res.status).toBe(400);
    expect(res.body.error.details.fieldErrors.eventDate).toEqual(['Choose a date from today onwards']);
  });
});

describe('DELETE /api/events/:id', () => {
  it('deletes a draft and then reports it missing', async () => {
    const cookie = await register(CUSTOMER);
    const { id } = await createEvent(cookie, { eventType: 'Wedding' });

    const res = await request(app).delete(`/api/events/${id}`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ id });

    const after = await request(app).get(`/api/events/${id}`).set('Cookie', cookie);
    expect(after.status).toBe(404);
  });

  it('refuses to delete an event that already has enquiries', async () => {
    const cookie = await register(CUSTOMER);
    const customerId = await userIdFor(CUSTOMER.email);
    const catererId = await createCaterer('caterer.delete-guard@example.com', 'Delete Guard Caterers');
    const { id } = await createEvent(cookie, fullEventPayload());

    await pool.query<ResultSetHeader>(
      'INSERT INTO enquiries (event_id, customer_id, caterer_id, message) VALUES (?, ?, ?, ?)',
      [id, customerId, catererId, 'Are you available?']
    );

    const res = await request(app).delete(`/api/events/${id}`).set('Cookie', cookie);
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('This event already has enquiries, so it can no longer be deleted.');
  });
});

describe('GET /api/events/:id/recommendations', () => {
  it('requires a submitted (ACTIVE) event', async () => {
    const cookie = await register(CUSTOMER);
    const { id } = await createEvent(cookie, fullEventPayload());

    const res = await request(app).get(`/api/events/${id}/recommendations`).set('Cookie', cookie);
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('Recommendations are available once the event has been submitted.');
  });

  it('guards against ACTIVE rows that lost a requirement through direct data edits', async () => {
    const cookie = await register(CUSTOMER);
    const id = await activateEvent(cookie);
    await pool.query<ResultSetHeader>('UPDATE events SET cuisine = NULL WHERE id = ?', [id]);

    const res = await request(app).get(`/api/events/${id}/recommendations`).set('Cookie', cookie);
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe(
      'This event is missing some requirements. Update it before requesting recommendations.'
    );
  });

  it('ranks eligible caterers, excludes ineligible moderation states, and explains results', async () => {
    const cookie = await register(CUSTOMER);
    const eventId = await activateEvent(cookie);

    const best = await createCaterer('caterer.best@example.com', 'Spice Route Kitchen');
    const second = await createCaterer('caterer.second@example.com', 'Golden Leaf Hospitality', {
      baseCity: 'Pune',
      capacityMin: 10,
      capacityMax: 500,
      cuisines: ['North Indian', 'Chinese'],
      mealTypes: ['Vegetarian', 'Jain'],
    });
    await createCaterer('caterer.far@example.com', 'Delhi Delights', {
      baseCity: 'Delhi',
      areas: ['Delhi'],
    });
    await createCaterer('caterer.pending@example.com', 'Pending Kitchens', { moderationStatus: 'PENDING_REVIEW' });
    await createCaterer('caterer.suspended@example.com', 'Suspended Kitchens', { moderationStatus: 'SUSPENDED' });
    await createCaterer('caterer.disabled@example.com', 'Disabled Kitchens', { userStatus: 'DEACTIVATED' });

    const res = await request(app).get(`/api/events/${eventId}/recommendations`).set('Cookie', cookie);
    expect(res.status).toBe(200);

    const { totalApproved, totalEligible, filtersFailed, results } = res.body.data;
    expect(totalApproved).toBe(3);
    expect(totalEligible).toBe(2);
    expect(filtersFailed).toEqual({
      serviceArea: 1,
      eventType: 0,
      capacity: 0,
      cuisine: 0,
      mealType: 0,
      notice: 0,
    });

    expect(results.map((item: { catererId: number }) => item.catererId)).toEqual([best, second]);
    expect(results[0].score).toBe(90);
    expect(results[1].score).toBe(80);
    expect(results[0].reasons).toEqual([
      'Within your ₹1,000 per-person budget',
      'Based in Mumbai',
      'Offers North Indian menus',
    ]);
    expect(results[0].businessName).toBe('Spice Route Kitchen');
    expect(results[0].factors.budgetFit).toBe(30);
  });

  it('returns an empty list with a per-filter breakdown when nobody qualifies', async () => {
    const cookie = await register(CUSTOMER);
    const eventId = await activateEvent(cookie, { ...fullEventPayload(), city: 'Nashik' });

    await createCaterer('caterer.a@example.com', 'Mumbai Kitchen');
    await createCaterer('caterer.b@example.com', 'Pune Kitchen', { areas: ['Pune', 'Mumbai'] });

    const res = await request(app).get(`/api/events/${eventId}/recommendations`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.results).toEqual([]);
    expect(res.body.data.totalEligible).toBe(0);
    expect(res.body.data.totalApproved).toBe(2);
    expect(res.body.data.filtersFailed.serviceArea).toBe(2);
  });

  it('reports the notice filter honestly', async () => {
    const cookie = await register(CUSTOMER);
    const eventId = await activateEvent(cookie, { ...fullEventPayload(), eventDate: futureDate(10) });

    await createCaterer('caterer.notice@example.com', 'Short Notice Kitchens', { noticeDays: 45 });
    await createCaterer('caterer.flexible@example.com', 'Flexible Kitchens', { noticeDays: null });

    const res = await request(app).get(`/api/events/${eventId}/recommendations`).set('Cookie', cookie);
    expect(res.body.data.filtersFailed.notice).toBe(1);
    expect(res.body.data.totalEligible).toBe(1);
    expect(res.body.data.results[0].businessName).toBe('Flexible Kitchens');
  });

  it('applies minScore to the displayed score without hiding totalEligible', async () => {
    const cookie = await register(CUSTOMER);
    const eventId = await activateEvent(cookie);
    await createCaterer('caterer.best@example.com', 'Spice Route Kitchen');

    const none = await request(app)
      .get(`/api/events/${eventId}/recommendations?minScore=100`)
      .set('Cookie', cookie);
    expect(none.status).toBe(200);
    expect(none.body.data.results).toEqual([]);
    expect(none.body.data.totalEligible).toBe(1);

    const kept = await request(app)
      .get(`/api/events/${eventId}/recommendations?minScore=90`)
      .set('Cookie', cookie);
    expect(kept.body.data.results).toHaveLength(1);
  });

  it('sorts by lowest indicative price with unpriced caterers last when asked', async () => {
    const cookie = await register(CUSTOMER);
    const eventId = await activateEvent(cookie);

    const expensive = await createCaterer('caterer.expensive@example.com', 'Premium Kitchens', {
      priceMinPp: 800,
      priceMaxPp: 900,
    });
    const affordable = await createCaterer('caterer.affordable@example.com', 'Value Kitchens', {
      baseCity: 'Pune',
      capacityMin: 10,
      capacityMax: 500,
      cuisines: ['North Indian', 'Chinese'],
      mealTypes: ['Vegetarian', 'Jain'],
      priceMinPp: 450,
      priceMaxPp: 600,
    });
    const unpriced = await createCaterer('caterer.unpriced@example.com', 'Unpriced Kitchens', {
      priceMinPp: null,
      priceMaxPp: null,
    });

    const byScore = await request(app).get(`/api/events/${eventId}/recommendations`).set('Cookie', cookie);
    expect(byScore.body.data.results.map((item: { catererId: number }) => item.catererId)).toEqual([
      expensive,
      affordable,
      unpriced,
    ]);

    const byPrice = await request(app)
      .get(`/api/events/${eventId}/recommendations?sort=price`)
      .set('Cookie', cookie);
    expect(byPrice.body.data.results.map((item: { catererId: number }) => item.catererId)).toEqual([
      affordable,
      expensive,
      unpriced,
    ]);
  });

  it('handles an empty approved-caterer pool without padding results', async () => {
    const cookie = await register(CUSTOMER);
    const eventId = await activateEvent(cookie);

    const res = await request(app).get(`/api/events/${eventId}/recommendations`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.results).toEqual([]);
    expect(res.body.data.totalApproved).toBe(0);
    expect(res.body.data.totalEligible).toBe(0);
  });

  it('validates id, sort, and minScore query parameters', async () => {
    const cookie = await register(CUSTOMER);
    const eventId = await activateEvent(cookie);

    const badSort = await request(app)
      .get(`/api/events/${eventId}/recommendations?sort=cheapest`)
      .set('Cookie', cookie);
    expect(badSort.status).toBe(400);
    expect(badSort.body.error.details.fieldErrors.sort).toBeDefined();

    const badScoreHigh = await request(app)
      .get(`/api/events/${eventId}/recommendations?minScore=150`)
      .set('Cookie', cookie);
    expect(badScoreHigh.status).toBe(400);

    const badScoreText = await request(app)
      .get(`/api/events/${eventId}/recommendations?minScore=ten`)
      .set('Cookie', cookie);
    expect(badScoreText.status).toBe(400);

    const badId = await request(app)
      .get('/api/events/abc/recommendations')
      .set('Cookie', cookie);
    expect(badId.status).toBe(400);
  });
});
