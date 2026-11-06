import type {
  EnquiryPayload,
  EnquiryStatus,
  EnquiryStatusPayload,
  NegotiationNotePayload,
  QuotationActionPayload,
  QuotationPayload,
  QuotationStatus,
  UserRole,
} from '@caterconnect/shared';
import type { PoolConnection } from 'mysql2/promise';

import { withTransaction } from '../db/pool.js';
import { conflictError, forbiddenError, notFoundError } from '../middleware/errors.js';
import { findEventById } from '../repositories/events.js';
import {
  appendStatusHistory,
  findAgreementByEnquiryId,
  findEnquiriesByCaterer,
  findEnquiriesByCustomer,
  findEnquiryById,
  findEnquiryDetailById,
  findNotesByEnquiry,
  findQuotationById,
  findQuotationsByEnquiry,
  insertAgreement,
  insertEnquiry,
  insertNote,
  type EnquiryRow,
  type EnquiryWithNamesRow,
  type QuotationRow,
} from '../repositories/enquiries.js';
import { findApprovedCatererById } from '../repositories/caterers.js';
import { insertNotification } from '../repositories/notifications.js';

/** Fire a notification without throwing — workflow must never fail due to notification errors. */
function fireNotification(payload: Parameters<typeof insertNotification>[0]): void {
  void insertNotification(payload).catch(() => {
    // intentionally swallowed — notifications are best-effort
  });
}

interface AuthenticatedUser {
  id: number;
  role: UserRole;
}

const OPEN_ENQUIRY_STATUSES: EnquiryStatus[] = ['SENT', 'VIEWED', 'QUOTED'];

function assertPartyAccess(enquiry: EnquiryRow, user: AuthenticatedUser): void {
  const isCustomer = user.role === 'CUSTOMER' && enquiry.customer_id === user.id;
  const isCaterer = user.role === 'CATERER' && enquiry.caterer_id === user.id;
  if (!isCustomer && !isCaterer) {
    throw notFoundError('Enquiry not found.');
  }
}

function assertCustomerOwns(enquiry: EnquiryRow, customerId: number): void {
  if (enquiry.customer_id !== customerId) {
    throw notFoundError('Enquiry not found.');
  }
}

function assertCatererOwns(enquiry: EnquiryRow, catererId: number): void {
  if (enquiry.caterer_id !== catererId) {
    throw notFoundError('Enquiry not found.');
  }
}

function assertOpenForCatererAction(enquiry: EnquiryRow): void {
  if (!OPEN_ENQUIRY_STATUSES.includes(enquiry.status)) {
    throw conflictError(`This enquiry is already ${enquiry.status.toLowerCase()}.`);
  }
}

function assertTerminalIfClosed(enquiry: EnquiryRow): void {
  if (['WITHDRAWN', 'CLOSED', 'DECLINED'].includes(enquiry.status)) {
    throw conflictError(`This enquiry is already ${enquiry.status.toLowerCase()}.`);
  }
}

export interface EnquiryListItem {
  id: number;
  status: EnquiryStatus;
  message: string | null;
  createdAt: string;
  updatedAt: string;
  customerId: number;
  customerName: string;
  catererId: number;
  catererBusinessName: string;
  event: {
    id: number;
    eventType: string;
    eventDate: string;
    city: string;
    guestCount: number;
    cuisine: string;
    mealType: string;
    maxBudget: number;
  };
}

export interface EnquiryDetail extends EnquiryListItem {
  notes: NegotiationNoteDto[];
  quotations: QuotationDto[];
  agreement: AgreementSummary | null;
}

export interface NegotiationNoteDto {
  id: number;
  enquiryId: number;
  authorId: number;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface QuotationDto {
  id: number;
  enquiryId: number;
  priceTotal: number;
  guestCount: number;
  menuDetails: string;
  inclusions: string | null;
  exclusions: string | null;
  additionalCharges: string | null;
  validUntil: string | null;
  status: QuotationStatus;
  revisesId: number | null;
  isCurrent: boolean;
  createdAt: string;
}

export interface AgreementSummary {
  id: number;
  quotationId: number;
  finalPrice: number;
  status: import('@caterconnect/shared').AgreementStatus;
  createdAt: string;
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value;
}

function toListItem(row: EnquiryWithNamesRow): EnquiryListItem {
  return {
    id: row.id,
    status: row.status,
    message: row.message,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
    customerId: row.customer_id,
    customerName: row.customer_name,
    catererId: row.caterer_id,
    catererBusinessName: row.caterer_business_name,
    event: {
      id: row.event_id,
      eventType: row.event_type,
      eventDate: row.event_date,
      city: row.city,
      guestCount: row.guest_count,
      cuisine: row.cuisine,
      mealType: row.meal_type,
      maxBudget: row.max_budget,
    },
  };
}

function toNoteDto(row: Awaited<ReturnType<typeof findNotesByEnquiry>>[number]): NegotiationNoteDto {
  return {
    id: row.id,
    enquiryId: row.enquiry_id,
    authorId: row.author_id,
    authorName: row.author_name,
    body: row.body,
    createdAt: toIso(row.created_at),
  };
}

function toQuotationDto(row: QuotationRow, currentQuotationId: number | null): QuotationDto {
  return {
    id: row.id,
    enquiryId: row.enquiry_id,
    priceTotal: row.price_total,
    guestCount: row.guest_count,
    menuDetails: row.menu_details,
    inclusions: row.inclusions,
    exclusions: row.exclusions,
    additionalCharges: row.additional_charges,
    validUntil: row.valid_until,
    status: row.status,
    revisesId: row.revises_id,
    isCurrent: row.id === currentQuotationId,
    createdAt: toIso(row.created_at),
  };
}

/** Customer creates an enquiry for a caterer on one of their events. */
export async function createEnquiry(
  customerId: number,
  payload: EnquiryPayload
): Promise<EnquiryListItem> {
  const event = await findEventById(payload.eventId);
  if (!event) {
    throw notFoundError('Event not found.');
  }
  if (event.customer_id !== customerId) {
    throw notFoundError('Event not found.');
  }
  if (event.status === 'ARCHIVED') {
    throw conflictError('Archived events cannot receive new enquiries.');
  }

  const caterer = await findApprovedCatererById(payload.catererId);
  if (!caterer) {
    throw notFoundError('Caterer not found.');
  }

  try {
    const id = await insertEnquiry({
      eventId: payload.eventId,
      customerId,
      catererId: payload.catererId,
      message: payload.message ?? null,
    });

    await appendStatusHistory('ENQUIRY', id, null, 'SENT', customerId);

    const detail = await findEnquiryDetailById(id);
    const listItem = toListItem(detail!);

    // Notify the caterer about the new enquiry
    fireNotification({
      userId: payload.catererId,
      type: 'ENQUIRY_RECEIVED',
      title: 'New enquiry received',
      body: `You have a new catering enquiry for a ${listItem.event.eventType} in ${listItem.event.city}.`,
      entityType: 'ENQUIRY',
      entityId: id,
      link: `/enquiries/${id}`,
    });

    return listItem;
  } catch (error) {
    // Surface the UNIQUE(event_id, caterer_id) constraint as a clean conflict.
    if (isDuplicateEnquiryError(error)) {
      throw conflictError('You have already sent an enquiry to this caterer for this event.');
    }
    throw error;
  }
}

function isDuplicateEnquiryError(error: unknown): boolean {
  return (
    error instanceof Error &&
    'code' in error &&
    (error as { code: string }).code === 'ER_DUP_ENTRY' &&
    error.message.includes('uq_enquiry_event_caterer')
  );
}

/** Role-scoped enquiry list. */
export async function listEnquiries(user: AuthenticatedUser): Promise<EnquiryListItem[]> {
  const rows =
    user.role === 'CUSTOMER'
      ? await findEnquiriesByCustomer(user.id)
      : await findEnquiriesByCaterer(user.id);
  return rows.map(toListItem);
}

/** Single enquiry with notes, quotations, and agreement summary.
 *  A caterer reading a SENT enquiry triggers an atomic SENT → VIEWED transition once. */
export async function getEnquiry(
  user: AuthenticatedUser,
  enquiryId: number
): Promise<EnquiryDetail> {
  const detail = await findEnquiryDetailById(enquiryId);
  if (!detail) {
    throw notFoundError('Enquiry not found.');
  }
  assertPartyAccess(detail, user);

  let viewedByCaterer = false;
  if (user.role === 'CATERER' && detail.status === 'SENT') {
    viewedByCaterer = await withTransaction(async (connection) => {
      const changed = await markEnquiryViewedWithHistory(enquiryId, user.id, connection);
      return changed;
    });
  }

  if (viewedByCaterer) {
    detail.status = 'VIEWED';
  }

  const [notes, quotations, agreement] = await Promise.all([
    findNotesByEnquiry(enquiryId),
    findQuotationsByEnquiry(enquiryId),
    findAgreementByEnquiryId(enquiryId),
  ]);

  const currentQuotationId = findCurrentQuotationId(quotations);

  return {
    ...toListItem(detail),
    notes: notes.map(toNoteDto),
    quotations: quotations.map((row) => toQuotationDto(row, currentQuotationId)),
    agreement: agreement
      ? {
          id: agreement.id,
          quotationId: agreement.quotation_id,
          finalPrice: agreement.final_price,
          status: agreement.status,
          createdAt: toIso(agreement.created_at),
        }
      : null,
  };
}

/** Atomically mark SENT → VIEWED and append history, returning whether it changed. */
async function markEnquiryViewedWithHistory(
  enquiryId: number,
  actorId: number,
  connection: PoolConnection
): Promise<boolean> {
  const [result] = await connection.query(
    `UPDATE enquiries SET status = 'VIEWED' WHERE id = ? AND status = 'SENT'`,
    [enquiryId]
  );
  const changed = (result as { affectedRows: number }).affectedRows > 0;
  if (changed) {
    await connection.query(
      `INSERT INTO status_history (entity_type, entity_id, from_status, to_status, actor_id)
       VALUES (?, ?, ?, ?, ?)`,
      ['ENQUIRY', enquiryId, 'SENT', 'VIEWED', actorId]
    );
  }
  return changed;
}

function findCurrentQuotationId(quotations: QuotationRow[]): number | null {
  // Most recent non-superseded, non-declined, non-expired quotation.
  return (
    quotations.find((q) => q.status === 'SENT' || q.status === 'ACCEPTED')?.id ??
    null
  );
}

/** Change enquiry status according to the state machine and party permissions. */
export async function changeEnquiryStatus(
  user: AuthenticatedUser,
  enquiryId: number,
  payload: EnquiryStatusPayload
): Promise<EnquiryListItem> {
  const enquiry = await findEnquiryById(enquiryId);
  if (!enquiry) {
    throw notFoundError('Enquiry not found.');
  }
  assertPartyAccess(enquiry, user);

  const { status: next } = payload;
  validateEnquiryTransition(enquiry.status, next, user.role);

  await withTransaction(async (connection) => {
    const [rows] = await connection.query(
      `SELECT id, status FROM enquiries WHERE id = ? FOR UPDATE`,
      [enquiryId]
    );
    const locked = (rows as { id: number; status: EnquiryStatus }[])[0];
    if (!locked) {
      throw notFoundError('Enquiry not found.');
    }
    validateEnquiryTransition(locked.status, next, user.role);

    await connection.query(`UPDATE enquiries SET status = ? WHERE id = ?`, [next, enquiryId]);
    await appendStatusHistory('ENQUIRY', enquiryId, locked.status, next, user.id, connection);
  });

  const detail = await findEnquiryDetailById(enquiryId);
  return toListItem(detail!);
}

function validateEnquiryTransition(
  from: EnquiryStatus,
  to: EnquiryStatus,
  role: UserRole
): void {
  const allowed: Partial<Record<EnquiryStatus, EnquiryStatus[]>> = {
    SENT: ['VIEWED', 'QUOTED', 'DECLINED', 'WITHDRAWN', 'CLOSED'],
    VIEWED: ['QUOTED', 'DECLINED', 'WITHDRAWN', 'CLOSED'],
    QUOTED: ['CLOSED'],
  };

  if (!allowed[from]?.includes(to)) {
    throw conflictError(`Cannot change enquiry from ${from} to ${to}.`);
  }

  if (to === 'WITHDRAWN' && role !== 'CUSTOMER') {
    throw forbiddenError('Only the customer can withdraw an enquiry.');
  }
  if (to === 'DECLINED' && role !== 'CATERER') {
    throw forbiddenError('Only the caterer can decline an enquiry.');
  }
  if (to === 'QUOTED' && role !== 'CATERER') {
    throw forbiddenError('Only the caterer can mark an enquiry as quoted.');
  }
  if (to === 'VIEWED' && role !== 'CATERER') {
    throw forbiddenError('Only the caterer can mark an enquiry as viewed.');
  }
}

/** Append a negotiation note. */
export async function addNote(
  user: AuthenticatedUser,
  enquiryId: number,
  payload: NegotiationNotePayload
): Promise<NegotiationNoteDto> {
  const enquiry = await findEnquiryById(enquiryId);
  if (!enquiry) {
    throw notFoundError('Enquiry not found.');
  }
  assertPartyAccess(enquiry, user);

  const id = await insertNote(enquiryId, user.id, payload.body);
  const notes = await findNotesByEnquiry(enquiryId);
  const created = notes.find((n) => n.id === id);
  const noteDto = toNoteDto(created!);

  // Notify the other party about the note
  const recipientId = user.role === 'CUSTOMER' ? enquiry.caterer_id : enquiry.customer_id;
  const isRevisionRequest = payload.body.startsWith('[Revision Request]');
  fireNotification({
    userId: recipientId,
    type: isRevisionRequest ? 'REVISION_REQUESTED' : 'NEGOTIATION_NOTE',
    title: isRevisionRequest ? 'Revision requested' : 'New message in enquiry thread',
    body: isRevisionRequest
      ? 'The customer has requested a revision to your quotation.'
      : payload.body.slice(0, 120),
    entityType: 'ENQUIRY',
    entityId: enquiryId,
    link: `/enquiries/${enquiryId}`,
  });

  return noteDto;
}

/** Caterer creates the first or a replacement quotation. */
export async function createQuotation(
  catererId: number,
  enquiryId: number,
  payload: QuotationPayload
): Promise<QuotationDto> {
  const enquiry = await findEnquiryById(enquiryId);
  if (!enquiry) {
    throw notFoundError('Enquiry not found.');
  }
  assertCatererOwns(enquiry, catererId);
  assertOpenForCatererAction(enquiry);

  const id = await withTransaction(async (connection) => {
    const quotationId = await insertQuotationWithConnection(
      {
        enquiryId,
        priceTotal: payload.priceTotal,
        guestCount: payload.guestCount,
        menuDetails: payload.menuDetails,
        inclusions: payload.inclusions ?? null,
        exclusions: payload.exclusions ?? null,
        additionalCharges: payload.additionalCharges ?? null,
        validUntil: payload.validUntil ?? null,
      },
      connection
    );

    await connection.query(
      `UPDATE enquiries SET status = 'QUOTED' WHERE id = ?`,
      [enquiryId]
    );

    await connection.query(
      `INSERT INTO status_history (entity_type, entity_id, from_status, to_status, actor_id)
       VALUES (?, ?, ?, ?, ?)`,
      ['QUOTATION', quotationId, null, 'SENT', catererId]
    );
    await connection.query(
      `INSERT INTO status_history (entity_type, entity_id, from_status, to_status, actor_id)
       VALUES (?, ?, ?, ?, ?)`,
      ['ENQUIRY', enquiryId, enquiry.status, 'QUOTED', catererId]
    );

    return quotationId;
  });

  const row = await findQuotationById(id);
  const dto = toQuotationDto(row!, null);

  // Notify the customer that a quotation has been sent
  fireNotification({
    userId: enquiry.customer_id,
    type: 'QUOTATION_RECEIVED',
    title: 'Quotation received',
    body: `Your caterer has sent you a quotation of \u20b9${payload.priceTotal.toLocaleString('en-IN')}.`,
    entityType: 'ENQUIRY',
    entityId: enquiryId,
    link: `/enquiries/${enquiryId}`,
  });

  return dto;
}

async function insertQuotationWithConnection(
  data: {
    enquiryId: number;
    priceTotal: number;
    guestCount: number;
    menuDetails: string;
    inclusions: string | null;
    exclusions: string | null;
    additionalCharges: string | null;
    validUntil: string | null;
  },
  connection: PoolConnection
): Promise<number> {
  const [result] = await connection.query(
    `INSERT INTO quotations (enquiry_id, price_total, guest_count, menu_details, inclusions,
                            exclusions, additional_charges, valid_until, status, revises_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'SENT', NULL)`,
    [
      data.enquiryId,
      data.priceTotal,
      data.guestCount,
      data.menuDetails,
      data.inclusions,
      data.exclusions,
      data.additionalCharges,
      data.validUntil,
    ]
  );
  return (result as { insertId: number }).insertId;
}

/** Caterer revises an existing SENT quotation. The old one becomes REVISED; the new one is current. */
export async function reviseQuotation(
  catererId: number,
  quotationId: number,
  payload: QuotationPayload
): Promise<QuotationDto> {
  const existing = await findQuotationById(quotationId);
  if (!existing) {
    throw notFoundError('Quotation not found.');
  }
  if (existing.status !== 'SENT') {
    throw conflictError('Only a sent quotation can be revised.');
  }

  const enquiry = await findEnquiryById(existing.enquiry_id);
  if (!enquiry) {
    throw notFoundError('Enquiry not found.');
  }
  assertCatererOwns(enquiry, catererId);
  assertOpenForCatererAction(enquiry);

  const newId = await withTransaction(async (connection) => {
    // Lock old quotation and re-verify status under concurrency.
    const [lockedRows] = await connection.query(
      `SELECT id, status FROM quotations WHERE id = ? FOR UPDATE`,
      [quotationId]
    );
    const locked = (lockedRows as { id: number; status: QuotationStatus }[])[0];
    if (!locked || locked.status !== 'SENT') {
      throw conflictError('This quotation can no longer be revised.');
    }

    await connection.query(
      `UPDATE quotations SET status = 'REVISED' WHERE id = ?`,
      [quotationId]
    );

    const [insertResult] = await connection.query(
      `INSERT INTO quotations (enquiry_id, price_total, guest_count, menu_details, inclusions,
                              exclusions, additional_charges, valid_until, status, revises_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'SENT', ?)`,
      [
        existing.enquiry_id,
        payload.priceTotal,
        payload.guestCount,
        payload.menuDetails,
        payload.inclusions ?? null,
        payload.exclusions ?? null,
        payload.additionalCharges ?? null,
        payload.validUntil ?? null,
        quotationId,
      ]
    );
    const newQuotationId = (insertResult as { insertId: number }).insertId;

    await connection.query(
      `INSERT INTO status_history (entity_type, entity_id, from_status, to_status, actor_id)
       VALUES (?, ?, ?, ?, ?)`,
      ['QUOTATION', quotationId, 'SENT', 'REVISED', catererId]
    );
    await connection.query(
      `INSERT INTO status_history (entity_type, entity_id, from_status, to_status, actor_id)
       VALUES (?, ?, ?, ?, ?)`,
      ['QUOTATION', newQuotationId, null, 'SENT', catererId]
    );

    return newQuotationId;
  });

  const row = await findQuotationById(newId);
  return toQuotationDto(row!, null);
}

/** Customer accepts or declines a quotation. */
export async function actOnQuotation(
  customerId: number,
  quotationId: number,
  payload: QuotationActionPayload
): Promise<{ agreementId?: number }> {
  const quotation = await findQuotationById(quotationId);
  if (!quotation) {
    throw notFoundError('Quotation not found.');
  }

  const enquiry = await findEnquiryById(quotation.enquiry_id);
  if (!enquiry) {
    throw notFoundError('Enquiry not found.');
  }
  assertCustomerOwns(enquiry, customerId);

  if (payload.action === 'accept') {
    if (quotation.status !== 'SENT') {
      throw conflictError('This quotation can no longer be accepted.');
    }
    assertTerminalIfClosed(enquiry);

    const agreementId = await withTransaction(async (connection) => {
      // Lock the quotation row and verify it is still current and SENT.
      const [quotationRows] = await connection.query(
        `SELECT id, enquiry_id, status FROM quotations WHERE id = ? AND enquiry_id = ? FOR UPDATE`,
        [quotationId, enquiry.id]
      );
      const lockedQuotation = (quotationRows as { id: number; enquiry_id: number; status: QuotationStatus }[])[0];
      if (!lockedQuotation) {
        throw conflictError('Quotation not found or does not belong to this enquiry.');
      }
      if (lockedQuotation.status !== 'SENT') {
        throw conflictError('This quotation can no longer be accepted.');
      }

      // Lock the enquiry and verify it is open.
      const [enquiryRows] = await connection.query(
        `SELECT id, status FROM enquiries WHERE id = ? FOR UPDATE`,
        [enquiry.id]
      );
      const lockedEnquiry = (enquiryRows as { id: number; status: EnquiryStatus }[])[0];
      if (!lockedEnquiry || !OPEN_ENQUIRY_STATUSES.includes(lockedEnquiry.status)) {
        throw conflictError('This enquiry is no longer open.');
      }

      // Guard against duplicate agreement.
      const [existing] = await connection.query(
        `SELECT id FROM agreements WHERE enquiry_id = ? FOR UPDATE`,
        [enquiry.id]
      );
      if ((existing as { id: number }[]).length > 0) {
        throw conflictError('An agreement already exists for this enquiry.');
      }

      await connection.query(`UPDATE quotations SET status = 'ACCEPTED' WHERE id = ?`, [quotationId]);
      await connection.query(`UPDATE enquiries SET status = 'CLOSED' WHERE id = ?`, [enquiry.id]);

      const id = await insertAgreement(
        {
          enquiryId: enquiry.id,
          quotationId,
          customerId: enquiry.customer_id,
          catererId: enquiry.caterer_id,
          finalPrice: quotation.price_total,
        },
        connection
      );

      await appendStatusHistory('QUOTATION', quotationId, 'SENT', 'ACCEPTED', customerId, connection);
      await appendStatusHistory('ENQUIRY', enquiry.id, lockedEnquiry.status, 'CLOSED', customerId, connection);
      await appendStatusHistory('AGREEMENT', id, null, 'ACCEPTED', customerId, connection);

      return id;
    });

    return { agreementId };
  }

  // Decline.
  if (quotation.status !== 'SENT') {
    throw conflictError('This quotation can no longer be declined.');
  }

  await withTransaction(async (connection) => {
    await connection.query(`UPDATE quotations SET status = 'DECLINED' WHERE id = ?`, [quotationId]);
    await connection.query(
      `INSERT INTO status_history (entity_type, entity_id, from_status, to_status, actor_id)
       VALUES (?, ?, ?, ?, ?)`,
      ['QUOTATION', quotationId, 'SENT', 'DECLINED', customerId]
    );
  });

  return {};
}

/** Loads the current quotation chain for an enquiry (service helper). */
export async function listQuotationsForEnquiry(
  user: AuthenticatedUser,
  enquiryId: number
): Promise<QuotationDto[]> {
  const enquiry = await findEnquiryById(enquiryId);
  if (!enquiry) {
    throw notFoundError('Enquiry not found.');
  }
  assertPartyAccess(enquiry, user);

  const rows = await findQuotationsByEnquiry(enquiryId);
  const currentId = findCurrentQuotationId(rows);
  return rows.map((row) => toQuotationDto(row, currentId));
}

/** Loads negotiation notes for an enquiry (service helper). */
export async function listNotesForEnquiry(
  user: AuthenticatedUser,
  enquiryId: number
): Promise<NegotiationNoteDto[]> {
  const enquiry = await findEnquiryById(enquiryId);
  if (!enquiry) {
    throw notFoundError('Enquiry not found.');
  }
  assertPartyAccess(enquiry, user);

  const rows = await findNotesByEnquiry(enquiryId);
  return rows.map(toNoteDto);
}
