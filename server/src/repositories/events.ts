import type { EventStatus } from '@caterconnect/shared';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';

import { pool, query } from '../db/pool.js';

export interface EventRow extends RowDataPacket {
  id: number;
  customer_id: number;
  /** Selected via DATE_FORMAT — the pool has no dateStrings option, raw DATE columns arrive as Date objects. */
  event_date: string | null;
  event_type: string | null;
  city: string | null;
  guest_count: number | null;
  cuisine: string | null;
  meal_type: string | null;
  max_budget: number | null;
  additional_notes: string | null;
  status: EventStatus;
  created_at: Date | string;
  updated_at: Date | string;
}

const EVENT_COLUMNS = `id, customer_id, DATE_FORMAT(event_date, '%Y-%m-%d') AS event_date,
       event_type, city, guest_count, cuisine, meal_type, max_budget, additional_notes,
       status, created_at, updated_at`;

/** `undefined` skips a column, `null` clears it. Column names come from a fixed map — never from user input. */
export interface EventWriteData {
  eventType?: string | null;
  eventDate?: string | null;
  city?: string | null;
  guestCount?: number | null;
  cuisine?: string | null;
  mealType?: string | null;
  maxBudget?: number | null;
  additionalNotes?: string | null;
  status?: EventStatus;
}

const WRITE_COLUMNS = [
  ['eventType', 'event_type'],
  ['eventDate', 'event_date'],
  ['city', 'city'],
  ['guestCount', 'guest_count'],
  ['cuisine', 'cuisine'],
  ['mealType', 'meal_type'],
  ['maxBudget', 'max_budget'],
  ['additionalNotes', 'additional_notes'],
] as const;

function definedWrites(data: EventWriteData): { columns: string[]; values: (string | number | null)[] } {
  const columns: string[] = [];
  const values: (string | number | null)[] = [];
  for (const [key, column] of WRITE_COLUMNS) {
    const value = data[key];
    if (value !== undefined) {
      columns.push(column);
      values.push(value);
    }
  }
  return { columns, values };
}

export async function findEventsByCustomer(customerId: number, status?: EventStatus): Promise<EventRow[]> {
  const conditions = ['customer_id = ?'];
  const params: (string | number)[] = [customerId];
  if (status) {
    conditions.push('status = ?');
    params.push(status);
  }
  return query<EventRow>(
    `SELECT ${EVENT_COLUMNS}
       FROM events
      WHERE ${conditions.join(' AND ')}
      ORDER BY updated_at DESC, id DESC`,
    params
  );
}

export async function findEventById(id: number): Promise<EventRow | null> {
  const rows = await query<EventRow>(`SELECT ${EVENT_COLUMNS} FROM events WHERE id = ? LIMIT 1`, [id]);
  return rows[0] ?? null;
}

export async function countEnquiriesForEvent(eventId: number): Promise<number> {
  const rows = await query<RowDataPacket>('SELECT COUNT(*) AS total FROM enquiries WHERE event_id = ?', [eventId]);
  return Number(rows[0]?.total ?? 0);
}

export async function insertEvent(customerId: number, data: EventWriteData): Promise<number> {
  const writes = definedWrites(data);
  const columns = ['customer_id', 'status', ...writes.columns];
  const values: (string | number | null)[] = [customerId, data.status ?? 'DRAFT', ...writes.values];
  const placeholders = columns.map(() => '?').join(', ');
  const [result] = await pool.query<ResultSetHeader>(
    `INSERT INTO events (${columns.join(', ')}) VALUES (${placeholders})`,
    values
  );
  return result.insertId;
}

export async function updateEventById(
  id: number,
  data: EventWriteData & { status: EventStatus }
): Promise<void> {
  const writes = definedWrites(data);
  const assignments = ['status = ?', ...writes.columns.map((column) => `${column} = ?`)];
  const values: (string | number | null)[] = [data.status, ...writes.values, id];
  await query<RowDataPacket>(`UPDATE events SET ${assignments.join(', ')} WHERE id = ?`, values);
}

export async function deleteEventById(id: number): Promise<void> {
  await query<RowDataPacket>('DELETE FROM events WHERE id = ?', [id]);
}
