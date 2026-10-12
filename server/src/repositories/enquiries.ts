import type {
  AgreementStatus,
  EnquiryStatus,
  QuotationStatus,
  StatusHistoryEntity,
  StatusHistoryStatus,
} from '@caterconnect/shared';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';

import { pool, query } from '../db/pool.js';

export interface EnquiryRow extends RowDataPacket {
  id: number;
  event_id: number;
  customer_id: number;
  caterer_id: number;
  message: string | null;
  status: EnquiryStatus;
  created_at: Date;
  updated_at: Date;
}

export interface EnquiryWithNamesRow extends EnquiryRow {
  customer_name: string;
  caterer_business_name: string;
  event_type: string;
  event_date: string;
  city: string;
  guest_count: number;
  cuisine: string;
  meal_type: string;
  max_budget: number;
}

export interface NegotiationNoteRow extends RowDataPacket {
  id: number;
  enquiry_id: number;
  author_id: number;
  author_name: string;
  body: string;
  created_at: Date;
}

export interface QuotationRow extends RowDataPacket {
  id: number;
  enquiry_id: number;
  price_total: number;
  guest_count: number;
  menu_details: string;
  inclusions: string | null;
  exclusions: string | null;
  additional_charges: string | null;
  valid_until: string | null;
  status: QuotationStatus;
  revises_id: number | null;
  created_at: Date;
}

export interface AgreementRow extends RowDataPacket {
  id: number;
  enquiry_id: number;
  quotation_id: number;
  customer_id: number;
  caterer_id: number;
  final_price: number;
  status: AgreementStatus;
  cancel_reason: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface StatusHistoryRow extends RowDataPacket {
  id: number;
  entity_type: StatusHistoryEntity;
  entity_id: number;
  from_status: string | null;
  to_status: string;
  actor_id: number | null;
  created_at: Date;
}

export interface EnquiryWriteData {
  eventId: number;
  customerId: number;
  catererId: number;
  message?: string | null;
}

export interface QuotationWriteData {
  enquiryId: number;
  priceTotal: number;
  guestCount: number;
  menuDetails: string;
  inclusions?: string | null;
  exclusions?: string | null;
  additionalCharges?: string | null;
  validUntil?: string | null;
  revisesId?: number | null;
}

export interface AgreementWriteData {
  enquiryId: number;
  quotationId: number;
  customerId: number;
  catererId: number;
  finalPrice: number;
}

const ENQUIRY_COLUMNS = `e.id, e.event_id, e.customer_id, e.caterer_id, e.message, e.status,
       DATE_FORMAT(e.created_at, '%Y-%m-%dT%H:%i:%sZ') AS created_at,
       DATE_FORMAT(e.updated_at, '%Y-%m-%dT%H:%i:%sZ') AS updated_at`;

const EVENT_SNAPSHOT_COLUMNS = `ev.event_type, DATE_FORMAT(ev.event_date, '%Y-%m-%d') AS event_date,
       ev.city, ev.guest_count, ev.cuisine, ev.meal_type, ev.max_budget`;

/** Loads one enquiry by id without authz filtering. */
export async function findEnquiryById(id: number): Promise<EnquiryRow | null> {
  const rows = await query<EnquiryRow>(
    `SELECT ${ENQUIRY_COLUMNS} FROM enquiries e WHERE e.id = ? LIMIT 1`,
    [id]
  );
  return rows[0] ?? null;
}

/** Loads one enquiry with party names and event snapshot. */
export async function findEnquiryDetailById(id: number): Promise<EnquiryWithNamesRow | null> {
  const rows = await query<EnquiryWithNamesRow>(
    `SELECT ${ENQUIRY_COLUMNS},
            cust.full_name AS customer_name,
            cp.business_name AS caterer_business_name,
            ${EVENT_SNAPSHOT_COLUMNS}
       FROM enquiries e
       JOIN users cust ON cust.id = e.customer_id
       JOIN caterer_profiles cp ON cp.user_id = e.caterer_id
       JOIN events ev ON ev.id = e.event_id
      WHERE e.id = ?
      LIMIT 1`,
    [id]
  );
  return rows[0] ?? null;
}

/** Lists enquiries for a customer, newest first. */
export async function findEnquiriesByCustomer(customerId: number): Promise<EnquiryWithNamesRow[]> {
  return query<EnquiryWithNamesRow>(
    `SELECT ${ENQUIRY_COLUMNS},
            cust.full_name AS customer_name,
            cp.business_name AS caterer_business_name,
            ${EVENT_SNAPSHOT_COLUMNS}
       FROM enquiries e
       JOIN users cust ON cust.id = e.customer_id
       JOIN caterer_profiles cp ON cp.user_id = e.caterer_id
       JOIN events ev ON ev.id = e.event_id
      WHERE e.customer_id = ?
      ORDER BY e.updated_at DESC, e.id DESC`,
    [customerId]
  );
}

/** Lists enquiries for a caterer, newest first. */
export async function findEnquiriesByCaterer(catererId: number): Promise<EnquiryWithNamesRow[]> {
  return query<EnquiryWithNamesRow>(
    `SELECT ${ENQUIRY_COLUMNS},
            cust.full_name AS customer_name,
            cp.business_name AS caterer_business_name,
            ${EVENT_SNAPSHOT_COLUMNS}
       FROM enquiries e
       JOIN users cust ON cust.id = e.customer_id
       JOIN caterer_profiles cp ON cp.user_id = e.caterer_id
       JOIN events ev ON ev.id = e.event_id
      WHERE e.caterer_id = ?
      ORDER BY e.updated_at DESC, e.id DESC`,
    [catererId]
  );
}

/** Inserts a new enquiry and returns its id. */
export async function insertEnquiry(data: EnquiryWriteData): Promise<number> {
  const [result] = await pool.query<ResultSetHeader>(
    `INSERT INTO enquiries (event_id, customer_id, caterer_id, message, status)
     VALUES (?, ?, ?, ?, 'SENT')`,
    [data.eventId, data.customerId, data.catererId, data.message ?? null]
  );
  return result.insertId;
}

/** Updates an enquiry status. Caller must ensure the transition is legal. */
export async function updateEnquiryStatus(
  id: number,
  status: EnquiryStatus
): Promise<void> {
  await query<RowDataPacket>(
    'UPDATE enquiries SET status = ? WHERE id = ?',
    [status, id]
  );
}

/** Atomically transitions SENT → VIEWED only if it is still SENT. Returns whether a change happened. */
export async function markEnquiryViewedIfSent(id: number): Promise<boolean> {
  const [result] = await pool.query<ResultSetHeader>(
    `UPDATE enquiries SET status = 'VIEWED' WHERE id = ? AND status = 'SENT'`,
    [id]
  );
  return result.affectedRows > 0;
}

/** Negotiation notes for an enquiry, oldest first. */
export async function findNotesByEnquiry(enquiryId: number): Promise<NegotiationNoteRow[]> {
  return query<NegotiationNoteRow>(
    `SELECT n.id, n.enquiry_id, n.author_id, u.full_name AS author_name, n.body, n.created_at
       FROM negotiation_notes n
       JOIN users u ON u.id = n.author_id
      WHERE n.enquiry_id = ?
      ORDER BY n.created_at ASC, n.id ASC`,
    [enquiryId]
  );
}

export async function insertNote(
  enquiryId: number,
  authorId: number,
  body: string
): Promise<number> {
  const [result] = await pool.query<ResultSetHeader>(
    `INSERT INTO negotiation_notes (enquiry_id, author_id, body) VALUES (?, ?, ?)`,
    [enquiryId, authorId, body]
  );
  return result.insertId;
}

/** Lists quotations for an enquiry, newest first. */
export async function findQuotationsByEnquiry(enquiryId: number): Promise<QuotationRow[]> {
  return query<QuotationRow>(
    `SELECT id, enquiry_id, price_total, guest_count, menu_details, inclusions, exclusions,
            additional_charges, DATE_FORMAT(valid_until, '%Y-%m-%d') AS valid_until,
            status, revises_id, created_at
       FROM quotations
      WHERE enquiry_id = ?
      ORDER BY created_at DESC, id DESC`,
    [enquiryId]
  );
}

export async function findQuotationById(id: number): Promise<QuotationRow | null> {
  const rows = await query<QuotationRow>(
    `SELECT id, enquiry_id, price_total, guest_count, menu_details, inclusions, exclusions,
            additional_charges, DATE_FORMAT(valid_until, '%Y-%m-%d') AS valid_until,
            status, revises_id, created_at
       FROM quotations
      WHERE id = ?
      LIMIT 1`,
    [id]
  );
  return rows[0] ?? null;
}

export async function insertQuotation(data: QuotationWriteData): Promise<number> {
  const [result] = await pool.query<ResultSetHeader>(
    `INSERT INTO quotations (enquiry_id, price_total, guest_count, menu_details, inclusions,
                            exclusions, additional_charges, valid_until, status, revises_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'SENT', ?)`,
    [
      data.enquiryId,
      data.priceTotal,
      data.guestCount,
      data.menuDetails,
      data.inclusions ?? null,
      data.exclusions ?? null,
      data.additionalCharges ?? null,
      data.validUntil ?? null,
      data.revisesId ?? null,
    ]
  );
  return result.insertId;
}

export async function updateQuotationStatus(
  id: number,
  status: QuotationStatus
): Promise<void> {
  await query<RowDataPacket>(
    'UPDATE quotations SET status = ? WHERE id = ?',
    [status, id]
  );
}

/** Agreement by id. */
export async function findAgreementById(id: number): Promise<AgreementRow | null> {
  const rows = await query<AgreementRow>(
    `SELECT id, enquiry_id, quotation_id, customer_id, caterer_id, final_price, status,
            cancel_reason,
            DATE_FORMAT(created_at, '%Y-%m-%dT%H:%i:%sZ') AS created_at,
            DATE_FORMAT(updated_at, '%Y-%m-%dT%H:%i:%sZ') AS updated_at
       FROM agreements
      WHERE id = ?
      LIMIT 1`,
    [id]
  );
  return rows[0] ?? null;
}

export async function findAgreementByEnquiryId(enquiryId: number): Promise<AgreementRow | null> {
  const rows = await query<AgreementRow>(
    `SELECT id, enquiry_id, quotation_id, customer_id, caterer_id, final_price, status,
            cancel_reason,
            DATE_FORMAT(created_at, '%Y-%m-%dT%H:%i:%sZ') AS created_at,
            DATE_FORMAT(updated_at, '%Y-%m-%dT%H:%i:%sZ') AS updated_at
       FROM agreements
      WHERE enquiry_id = ?
      LIMIT 1`,
    [enquiryId]
  );
  return rows[0] ?? null;
}

export async function findAgreementsByCustomer(customerId: number): Promise<AgreementRow[]> {
  return query<AgreementRow>(
    `SELECT id, enquiry_id, quotation_id, customer_id, caterer_id, final_price, status,
            cancel_reason,
            DATE_FORMAT(created_at, '%Y-%m-%dT%H:%i:%sZ') AS created_at,
            DATE_FORMAT(updated_at, '%Y-%m-%dT%H:%i:%sZ') AS updated_at
       FROM agreements
      WHERE customer_id = ?
      ORDER BY updated_at DESC, id DESC`,
    [customerId]
  );
}

export async function findAgreementsByCaterer(catererId: number): Promise<AgreementRow[]> {
  return query<AgreementRow>(
    `SELECT id, enquiry_id, quotation_id, customer_id, caterer_id, final_price, status,
            cancel_reason,
            DATE_FORMAT(created_at, '%Y-%m-%dT%H:%i:%sZ') AS created_at,
            DATE_FORMAT(updated_at, '%Y-%m-%dT%H:%i:%sZ') AS updated_at
       FROM agreements
      WHERE caterer_id = ?
      ORDER BY updated_at DESC, id DESC`,
    [catererId]
  );
}

export async function insertAgreement(
  data: AgreementWriteData,
  connection?: import('mysql2/promise').PoolConnection
): Promise<number> {
  const executor = connection ?? pool;
  const [result] = await executor.query<ResultSetHeader>(
    `INSERT INTO agreements (enquiry_id, quotation_id, customer_id, caterer_id, final_price, status)
     VALUES (?, ?, ?, ?, ?, 'ACCEPTED')`,
    [data.enquiryId, data.quotationId, data.customerId, data.catererId, data.finalPrice]
  );
  return result.insertId;
}

export async function cancelAgreement(
  id: number,
  reason?: string | null
): Promise<void> {
  await query<RowDataPacket>(
    `UPDATE agreements SET status = 'CANCELLED', cancel_reason = ? WHERE id = ? AND status = 'ACCEPTED'`,
    [reason ?? null, id]
  );
}

/** Append-only status history. Use inside a transaction for atomic transitions. */
export async function appendStatusHistory(
  entityType: StatusHistoryEntity,
  entityId: number,
  fromStatus: StatusHistoryStatus | null,
  toStatus: StatusHistoryStatus,
  actorId: number | null,
  connection?: import('mysql2/promise').PoolConnection,
  reason?: string | null
): Promise<void> {
  const executor = connection ?? pool;
  await executor.query(
    `INSERT INTO status_history (entity_type, entity_id, from_status, to_status, actor_id, reason)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [entityType, entityId, fromStatus, toStatus, actorId, reason ?? null]
  );
}

