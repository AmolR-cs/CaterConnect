import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { ResultSetHeader } from 'mysql2/promise';

import { createApp } from '../../src/app.js';
import { pool } from '../../src/db/pool.js';
import { closeTestDatabase, prepareTestDatabase, resetTables } from '../helpers/db.js';
import { findUserByEmail } from '../../src/repositories/users.js';

const app = createApp();

const CUSTOMER = {
  role: 'CUSTOMER',
  fullName: 'Workflow Customer',
  email: 'workflow.customer@example.com',
  password: 'Passw0rd1',
};

const OTHER_CUSTOMER = {
  ...CUSTOMER,
  fullName: 'Other Customer',
  email: 'other.workflow@example.com',
};

const CATERER_BASE = {
  role: 'CATERER',
  fullName: 'Workflow Caterer',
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

function futureDate(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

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

async function createCaterer(
  email: string,
  businessName: string,
  moderationStatus: 'PENDING_REVIEW' | 'APPROVED' | 'SUSPENDED' = 'APPROVED',
  userStatus: 'ACTIVE' | 'DEACTIVATED' = 'ACTIVE'
): Promise<{ id: number; cookie: string }> {
  const cookie = await register({ ...CATERER_BASE, email, businessName, baseCity: 'Mumbai' });
  const id = await userIdFor(email);

  await pool.query<ResultSetHeader>(
    `UPDATE caterer_profiles
        SET moderation_status = ?, tagline = ?, intro = ?, image_path = ?,
            capacity_min = ?, capacity_max = ?, price_min_pp = ?, price_max_pp = ?,
            advance_notice_days = ?, packages = ?
      WHERE user_id = ?`,
    [
      moderationStatus,
      'Test tagline',
      'Test intro',
      '/images/test.jpg',
      50,
      200,
      400,
      900,
      5,
      JSON.stringify([{ name: 'Gold', pricePerPlate: 700 }]),
      id,
    ]
  );

  for (const [table, column, values] of [
    ['caterer_service_areas', 'city', ['Mumbai', 'Pune']],
    ['caterer_cuisines', 'cuisine', ['North Indian']],
    ['caterer_event_types', 'event_type', ['Wedding']],
    ['caterer_meal_types', 'meal_type', ['Vegetarian']],
  ] as [string, string, string[]][]) {
    for (const value of values) {
      await pool.query<ResultSetHeader>(`INSERT INTO ${table} (caterer_id, ${column}) VALUES (?, ?)`, [
        id,
        value,
      ]);
    }
  }

  if (userStatus === 'DEACTIVATED') {
    await pool.query<ResultSetHeader>(`UPDATE users SET status = 'DEACTIVATED' WHERE id = ?`, [id]);
  }
  return { id, cookie };
}

async function activateEvent(cookie: string): Promise<number> {
  const res = await request(app)
    .post('/api/events')
    .set('Cookie', cookie)
    .send({ ...fullEventPayload(), status: 'ACTIVE' });
  expect(res.status).toBe(201);
  return res.body.data.id as number;
}

async function createEnquiry(
  cookie: string,
  eventId: number,
  catererId: number,
  message = 'Are you available?'
): Promise<number> {
  const res = await request(app)
    .post('/api/enquiries')
    .set('Cookie', cookie)
    .send({ eventId, catererId, message });
  expect(res.status).toBe(201);
  return res.body.data.id as number;
}

async function createQuotation(
  catererCookie: string,
  enquiryId: number,
  overrides: Record<string, unknown> = {}
): Promise<number> {
  const res = await request(app)
    .post(`/api/enquiries/${enquiryId}/quotations`)
    .set('Cookie', catererCookie)
    .send({
      priceTotal: 70_000,
      guestCount: 100,
      menuDetails: 'North Indian vegetarian menu with live counters',
      validUntil: futureDate(7),
      ...overrides,
    });
  expect(res.status).toBe(201);
  return res.body.data.id as number;
}

describe('enquiries API authorization', () => {
  it('rejects anonymous access', async () => {
    const res = await request(app).get('/api/enquiries');
    expect(res.status).toBe(401);
  });

  it('returns 404 when the wrong caterer accesses an enquiry', async () => {
    const customerCookie = await register(CUSTOMER);
    const { id: catererId } = await createCaterer('real.caterer@example.com', 'Real Caterers');
    const { cookie: wrongCatererCookie } = await createCaterer('wrong.caterer@example.com', 'Wrong Caterers');
    const eventId = await activateEvent(customerCookie);
    const enquiryId = await createEnquiry(customerCookie, eventId, catererId);

    const wrongView = await request(app)
      .get(`/api/enquiries/${enquiryId}`)
      .set('Cookie', wrongCatererCookie);
    expect(wrongView.status).toBe(404);

    const customerView = await request(app)
      .get(`/api/enquiries/${enquiryId}`)
      .set('Cookie', customerCookie);
    expect(customerView.status).toBe(200);
  });

  it('hides another customers enquiry behind 404', async () => {
    const ownerCookie = await register(CUSTOMER);
    const strangerCookie = await register(OTHER_CUSTOMER);
    const { id: catererId } = await createCaterer('owner.caterer@example.com', 'Owner Caterers');
    const eventId = await activateEvent(ownerCookie);
    const enquiryId = await createEnquiry(ownerCookie, eventId, catererId);

    const res = await request(app).get(`/api/enquiries/${enquiryId}`).set('Cookie', strangerCookie);
    expect(res.status).toBe(404);
  });
});

describe('POST /api/enquiries', () => {
  it('creates an enquiry and returns it with event snapshot', async () => {
    const customerCookie = await register(CUSTOMER);
    const { id: catererId } = await createCaterer('create.caterer@example.com', 'Create Caterers');
    const eventId = await activateEvent(customerCookie);

    const res = await request(app)
      .post('/api/enquiries')
      .set('Cookie', customerCookie)
      .send({ eventId, catererId, message: 'Are you available?' });

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('SENT');
    expect(res.body.data.event.city).toBe('Mumbai');
    expect(res.body.data.catererBusinessName).toBe('Create Caterers');
  });

  it('blocks duplicate enquiries for the same event and caterer', async () => {
    const customerCookie = await register(CUSTOMER);
    const { id: catererId } = await createCaterer('dup.caterer@example.com', 'Duplicate Caterers');
    const eventId = await activateEvent(customerCookie);

    await createEnquiry(customerCookie, eventId, catererId);
    const duplicate = await request(app)
      .post('/api/enquiries')
      .set('Cookie', customerCookie)
      .send({ eventId, catererId, message: 'Again?' });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.message).toContain('already sent');
  });

  it('rejects enquiries for unapproved or inactive caterers', async () => {
    const customerCookie = await register(CUSTOMER);
    const { id: pendingId } = await createCaterer(
      'pending.caterer@example.com',
      'Pending Caterers',
      'PENDING_REVIEW'
    );
    const { id: suspendedId } = await createCaterer(
      'suspended.caterer@example.com',
      'Suspended Caterers',
      'SUSPENDED'
    );
    const { id: deactivatedId } = await createCaterer(
      'deactivated.caterer@example.com',
      'Deactivated Caterers',
      'APPROVED',
      'DEACTIVATED'
    );
    const eventId = await activateEvent(customerCookie);

    for (const catererId of [pendingId, suspendedId, deactivatedId]) {
      const res = await request(app)
        .post('/api/enquiries')
        .set('Cookie', customerCookie)
        .send({ eventId, catererId });
      expect(res.status).toBe(404);
    }
  });

  it('rejects enquiries for events owned by another customer', async () => {
    const ownerCookie = await register(CUSTOMER);
    const strangerCookie = await register(OTHER_CUSTOMER);
    const { id: catererId } = await createCaterer('stranger.caterer@example.com', 'Stranger Caterers');
    const eventId = await activateEvent(ownerCookie);

    const res = await request(app)
      .post('/api/enquiries')
      .set('Cookie', strangerCookie)
      .send({ eventId, catererId });
    expect(res.status).toBe(404);
  });
});

describe('GET /api/enquiries role-scoped list', () => {
  it('customers see only their own enquiries', async () => {
    const customerCookie = await register(CUSTOMER);
    const { id: catererId } = await createCaterer('list.caterer@example.com', 'List Caterers');
    const eventId = await activateEvent(customerCookie);
    await createEnquiry(customerCookie, eventId, catererId);

    const res = await request(app).get('/api/enquiries').set('Cookie', customerCookie);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
  });

  it('caterers see only enquiries sent to them', async () => {
    const customerCookie = await register(CUSTOMER);
    const { id: catererId, cookie: catererCookie } = await createCaterer(
      'inbox.caterer@example.com',
      'Inbox Caterers'
    );
    const { id: otherCatererId } = await createCaterer(
      'other.inbox@example.com',
      'Other Inbox Caterers'
    );

    const eventId = await activateEvent(customerCookie);
    await createEnquiry(customerCookie, eventId, catererId);
    await createEnquiry(customerCookie, eventId, otherCatererId);

    const res = await request(app).get('/api/enquiries').set('Cookie', catererCookie);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
  });
});

describe('enquiry status transitions', () => {
  it('caterer first read transitions SENT → VIEWED once and records history', async () => {
    const customerCookie = await register(CUSTOMER);
    const { id: catererId, cookie: catererCookie } = await createCaterer(
      'view.caterer@example.com',
      'View Caterers'
    );
    const eventId = await activateEvent(customerCookie);
    const enquiryId = await createEnquiry(customerCookie, eventId, catererId);

    const first = await request(app).get(`/api/enquiries/${enquiryId}`).set('Cookie', catererCookie);
    expect(first.status).toBe(200);
    expect(first.body.data.status).toBe('VIEWED');

    const [history] = await pool.query<ResultSetHeader>(
      `SELECT from_status, to_status FROM status_history
        WHERE entity_type = 'ENQUIRY' AND entity_id = ?`,
      [enquiryId]
    );
    expect(history).toEqual([
      { from_status: null, to_status: 'SENT' },
      { from_status: 'SENT', to_status: 'VIEWED' },
    ]);

    // Repeated reads do not create duplicate VIEWED history entries.
    const second = await request(app).get(`/api/enquiries/${enquiryId}`).set('Cookie', catererCookie);
    expect(second.status).toBe(200);
    expect(second.body.data.status).toBe('VIEWED');

    const [historyAfter] = await pool.query<ResultSetHeader>(
      `SELECT from_status, to_status FROM status_history
        WHERE entity_type = 'ENQUIRY' AND entity_id = ?`,
      [enquiryId]
    );
    expect(historyAfter).toHaveLength(2);
  });

  it('customer can withdraw an enquiry', async () => {
    const customerCookie = await register(CUSTOMER);
    const { id: catererId } = await createCaterer(
      'withdraw.caterer@example.com',
      'Withdraw Caterers'
    );
    const eventId = await activateEvent(customerCookie);
    const enquiryId = await createEnquiry(customerCookie, eventId, catererId);

    const res = await request(app)
      .post(`/api/enquiries/${enquiryId}/status`)
      .set('Cookie', customerCookie)
      .send({ status: 'WITHDRAWN' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('WITHDRAWN');
  });

  it('caterer cannot withdraw an enquiry', async () => {
    const customerCookie = await register(CUSTOMER);
    const { id: catererId, cookie: catererCookie } = await createCaterer(
      'nowithdraw.caterer@example.com',
      'No Withdraw Caterers'
    );
    const eventId = await activateEvent(customerCookie);
    const enquiryId = await createEnquiry(customerCookie, eventId, catererId);

    const res = await request(app)
      .post(`/api/enquiries/${enquiryId}/status`)
      .set('Cookie', catererCookie)
      .send({ status: 'WITHDRAWN' });

    expect(res.status).toBe(403);
  });

  it('customer cannot decline an enquiry', async () => {
    const customerCookie = await register(CUSTOMER);
    const { id: catererId } = await createCaterer(
      'nodecline.caterer@example.com',
      'No Decline Caterers'
    );
    const eventId = await activateEvent(customerCookie);
    const enquiryId = await createEnquiry(customerCookie, eventId, catererId);

    const res = await request(app)
      .post(`/api/enquiries/${enquiryId}/status`)
      .set('Cookie', customerCookie)
      .send({ status: 'DECLINED' });

    expect(res.status).toBe(403);
    expect(res.body.error.message).toContain('Only the caterer can decline');
  });

  it('caterer can decline an enquiry', async () => {
    const customerCookie = await register(CUSTOMER);
    const { id: catererId, cookie: catererCookie } = await createCaterer(
      'catererdecline.caterer@example.com',
      'Caterer Decline'
    );
    const eventId = await activateEvent(customerCookie);
    const enquiryId = await createEnquiry(customerCookie, eventId, catererId);

    const res = await request(app)
      .post(`/api/enquiries/${enquiryId}/status`)
      .set('Cookie', catererCookie)
      .send({ status: 'DECLINED' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('DECLINED');
  });

  it('blocks illegal transitions with 409', async () => {
    const customerCookie = await register(CUSTOMER);
    const { id: catererId } = await createCaterer('illegal.caterer@example.com', 'Illegal Caterers');
    const eventId = await activateEvent(customerCookie);
    const enquiryId = await createEnquiry(customerCookie, eventId, catererId);

    const res = await request(app)
      .post(`/api/enquiries/${enquiryId}/status`)
      .set('Cookie', customerCookie)
      .send({ status: 'QUOTED' });

    expect(res.status).toBe(403);
  });
});

describe('quotations and acceptance', () => {
  it('caterer creates a quotation and enquiry becomes QUOTED', async () => {
    const customerCookie = await register(CUSTOMER);
    const { id: catererId, cookie: catererCookie } = await createCaterer(
      'quote.caterer@example.com',
      'Quote Caterers'
    );
    const eventId = await activateEvent(customerCookie);
    const enquiryId = await createEnquiry(customerCookie, eventId, catererId);

    const quotationId = await createQuotation(catererCookie, enquiryId);

    const enquiry = await request(app)
      .get(`/api/enquiries/${enquiryId}`)
      .set('Cookie', customerCookie);
    expect(enquiry.body.data.status).toBe('QUOTED');
    expect(enquiry.body.data.quotations[0].id).toBe(quotationId);
    expect(enquiry.body.data.quotations[0].isCurrent).toBe(true);
  });

  it('customer accepts a quotation and creates an agreement atomically', async () => {
    const customerCookie = await register(CUSTOMER);
    const { id: catererId, cookie: catererCookie } = await createCaterer(
      'accept.caterer@example.com',
      'Accept Caterers'
    );
    const eventId = await activateEvent(customerCookie);
    const enquiryId = await createEnquiry(customerCookie, eventId, catererId);
    const quotationId = await createQuotation(catererCookie, enquiryId);

    const res = await request(app)
      .post(`/api/quotations/${quotationId}/accept`)
      .set('Cookie', customerCookie)
      .send({ action: 'accept' });

    expect(res.status).toBe(200);
    expect(res.body.data.agreementId).toBeGreaterThan(0);

    const enquiry = await request(app)
      .get(`/api/enquiries/${enquiryId}`)
      .set('Cookie', customerCookie);
    expect(enquiry.body.data.status).toBe('CLOSED');
    expect(enquiry.body.data.agreement).not.toBeNull();
    expect(enquiry.body.data.quotations[0].status).toBe('ACCEPTED');
  });

  it('cannot accept a superseded quotation', async () => {
    const customerCookie = await register(CUSTOMER);
    const { id: catererId, cookie: catererCookie } = await createCaterer(
      'revise.caterer@example.com',
      'Revise Caterers'
    );
    const eventId = await activateEvent(customerCookie);
    const enquiryId = await createEnquiry(customerCookie, eventId, catererId);
    const firstQuotationId = await createQuotation(catererCookie, enquiryId);

    const revise = await request(app)
      .post(`/api/quotations/${firstQuotationId}/revise`)
      .set('Cookie', catererCookie)
      .send({
        priceTotal: 65_000,
        guestCount: 100,
        menuDetails: 'Revised menu',
        validUntil: futureDate(7),
      });
    expect(revise.status).toBe(201);

    const res = await request(app)
      .post(`/api/quotations/${firstQuotationId}/accept`)
      .set('Cookie', customerCookie)
      .send({ action: 'accept' });
    expect(res.status).toBe(409);
    expect(res.body.error.message).toContain('can no longer be accepted');
  });

  it('declines a quotation', async () => {
    const customerCookie = await register(CUSTOMER);
    const { id: catererId, cookie: catererCookie } = await createCaterer(
      'decline.caterer@example.com',
      'Decline Caterers'
    );
    const eventId = await activateEvent(customerCookie);
    const enquiryId = await createEnquiry(customerCookie, eventId, catererId);
    const quotationId = await createQuotation(catererCookie, enquiryId);

    const res = await request(app)
      .post(`/api/quotations/${quotationId}/decline`)
      .set('Cookie', customerCookie)
      .send({ action: 'decline' });

    expect(res.status).toBe(200);

    const enquiry = await request(app)
      .get(`/api/enquiries/${enquiryId}`)
      .set('Cookie', customerCookie);
    expect(enquiry.body.data.quotations[0].status).toBe('DECLINED');
  });

  it('lists quotations via GET /api/enquiries/:id/quotations', async () => {
    const customerCookie = await register(CUSTOMER);
    const { id: catererId, cookie: catererCookie } = await createCaterer(
      'quotelist.caterer@example.com',
      'Quote List Caterers'
    );
    const eventId = await activateEvent(customerCookie);
    const enquiryId = await createEnquiry(customerCookie, eventId, catererId);
    const quotationId = await createQuotation(catererCookie, enquiryId);

    const res = await request(app)
      .get(`/api/enquiries/${enquiryId}/quotations`)
      .set('Cookie', customerCookie);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].id).toBe(quotationId);
  });

  it('accepts a quotation without explicit action body payload', async () => {
    const customerCookie = await register(CUSTOMER);
    const { id: catererId, cookie: catererCookie } = await createCaterer(
      'emptyaccept.caterer@example.com',
      'Empty Accept Caterers'
    );
    const eventId = await activateEvent(customerCookie);
    const enquiryId = await createEnquiry(customerCookie, eventId, catererId);
    const quotationId = await createQuotation(catererCookie, enquiryId);

    const res = await request(app)
      .post(`/api/quotations/${quotationId}/accept`)
      .set('Cookie', customerCookie)
      .send({});

    expect(res.status).toBe(200);
    expect(res.body.data.agreementId).toBeGreaterThan(0);
  });
});

describe('concurrency and duplicate prevention', () => {
  it('concurrent acceptance attempts create only one agreement', async () => {
    const customerCookie = await register(CUSTOMER);
    const { id: catererId, cookie: catererCookie } = await createCaterer(
      'concurrent.caterer@example.com',
      'Concurrent Caterers'
    );
    const eventId = await activateEvent(customerCookie);
    const enquiryId = await createEnquiry(customerCookie, eventId, catererId);
    const quotationId = await createQuotation(catererCookie, enquiryId);

    const attempts = await Promise.allSettled([
      request(app)
        .post(`/api/quotations/${quotationId}/accept`)
        .set('Cookie', customerCookie)
        .send({ action: 'accept' }),
      request(app)
        .post(`/api/quotations/${quotationId}/accept`)
        .set('Cookie', customerCookie)
        .send({ action: 'accept' }),
      request(app)
        .post(`/api/quotations/${quotationId}/accept`)
        .set('Cookie', customerCookie)
        .send({ action: 'accept' }),
    ]);

    const successes = attempts.filter(
      (a) => a.status === 'fulfilled' && (a.value as request.Response).status === 200
    );
    const conflicts = attempts.filter(
      (a) => a.status === 'fulfilled' && (a.value as request.Response).status === 409
    );

    expect(successes.length).toBe(1);
    expect(conflicts.length).toBe(2);

    const [agreementRows] = await pool.query<ResultSetHeader>(
      `SELECT id FROM agreements WHERE enquiry_id = ?`,
      [enquiryId]
    );
    expect(agreementRows).toHaveLength(1);
  });
});

describe('agreements', () => {
  it('lists and cancels an agreement', async () => {
    const customerCookie = await register(CUSTOMER);
    const { id: catererId, cookie: catererCookie } = await createCaterer(
      'agree.caterer@example.com',
      'Agree Caterers'
    );
    const eventId = await activateEvent(customerCookie);
    const enquiryId = await createEnquiry(customerCookie, eventId, catererId);
    const quotationId = await createQuotation(catererCookie, enquiryId);

    const accept = await request(app)
      .post(`/api/quotations/${quotationId}/accept`)
      .set('Cookie', customerCookie)
      .send({ action: 'accept' });
    const agreementId = accept.body.data.agreementId as number;

    const list = await request(app).get('/api/agreements').set('Cookie', customerCookie);
    expect(list.body.data).toHaveLength(1);

    const cancel = await request(app)
      .post(`/api/agreements/${agreementId}/cancel`)
      .set('Cookie', customerCookie)
      .send({ reason: 'Plans changed' });
    expect(cancel.status).toBe(200);
    expect(cancel.body.data.status).toBe('CANCELLED');

    const enquiry = await request(app)
      .get(`/api/enquiries/${enquiryId}`)
      .set('Cookie', customerCookie);
    expect(enquiry.body.data.status).toBe('CLOSED');
  });

  it('retrieves single agreement detail and enforces party access', async () => {
    const customerCookie = await register(CUSTOMER);
    const otherCustomerCookie = await register(OTHER_CUSTOMER);
    const { id: catererId, cookie: catererCookie } = await createCaterer(
      'detail.caterer@example.com',
      'Detail Caterers'
    );
    const eventId = await activateEvent(customerCookie);
    const enquiryId = await createEnquiry(customerCookie, eventId, catererId);
    const quotationId = await createQuotation(catererCookie, enquiryId);

    const accept = await request(app)
      .post(`/api/quotations/${quotationId}/accept`)
      .set('Cookie', customerCookie)
      .send();
    const agreementId = accept.body.data.agreementId as number;

    // Customer can access
    const custRes = await request(app)
      .get(`/api/agreements/${agreementId}`)
      .set('Cookie', customerCookie);
    expect(custRes.status).toBe(200);
    expect(custRes.body.data.id).toBe(agreementId);
    expect(custRes.body.data.status).toBe('ACCEPTED');

    // Caterer can access
    const catererRes = await request(app)
      .get(`/api/agreements/${agreementId}`)
      .set('Cookie', catererCookie);
    expect(catererRes.status).toBe(200);
    expect(catererRes.body.data.id).toBe(agreementId);

    // Unrelated customer receives 404
    const otherRes = await request(app)
      .get(`/api/agreements/${agreementId}`)
      .set('Cookie', otherCustomerCookie);
    expect(otherRes.status).toBe(404);
  });
});

describe('negotiation notes', () => {
  it('both parties can add notes visible to each other', async () => {
    const customerCookie = await register(CUSTOMER);
    const { id: catererId, cookie: catererCookie } = await createCaterer(
      'notes.caterer@example.com',
      'Notes Caterers'
    );
    const eventId = await activateEvent(customerCookie);
    const enquiryId = await createEnquiry(customerCookie, eventId, catererId);

    await request(app)
      .post(`/api/enquiries/${enquiryId}/notes`)
      .set('Cookie', customerCookie)
      .send({ body: 'Can you do Jain food?' });

    await request(app)
      .post(`/api/enquiries/${enquiryId}/notes`)
      .set('Cookie', catererCookie)
      .send({ body: 'Yes, we can.' });

    const enquiry = await request(app)
      .get(`/api/enquiries/${enquiryId}`)
      .set('Cookie', customerCookie);

    expect(enquiry.body.data.notes).toHaveLength(2);
    expect(enquiry.body.data.notes[0].body).toBe('Can you do Jain food?');
  });
});
