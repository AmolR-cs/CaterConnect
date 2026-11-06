import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';

import { pool } from '../db/pool.js';

export interface NotificationRow {
  id: number;
  userId: number;
  type: string;
  title: string;
  body: string;
  entityType: string | null;
  entityId: number | null;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

interface NotificationDbRow extends RowDataPacket {
  id: number;
  user_id: number;
  type: string;
  title: string;
  body: string;
  entity_type: string | null;
  entity_id: number | null;
  link: string | null;
  is_read: number;
  created_at: string;
}

function mapRow(row: NotificationDbRow): NotificationRow {
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type,
    title: row.title,
    body: row.body,
    entityType: row.entity_type,
    entityId: row.entity_id,
    link: row.link,
    isRead: row.is_read === 1,
    createdAt: row.created_at,
  };
}

export interface CreateNotificationPayload {
  userId: number;
  type: string;
  title: string;
  body: string;
  entityType?: string;
  entityId?: number;
  link?: string;
}

/** Insert one notification. Safe to call inside an existing transaction via conn. */
export async function insertNotification(
  payload: CreateNotificationPayload,
  conn?: PoolConnection
): Promise<void> {
  const db = conn ?? pool;
  await db.execute<ResultSetHeader>(
    `INSERT INTO notifications (user_id, type, title, body, entity_type, entity_id, link)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      payload.userId,
      payload.type,
      payload.title,
      payload.body,
      payload.entityType ?? null,
      payload.entityId ?? null,
      payload.link ?? null,
    ]
  );
}

/** Fetch unread count for a user. */
export async function countUnread(userId: number): Promise<number> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ? AND is_read = 0`,
    [userId]
  );
  return (rows[0] as { cnt: number }).cnt;
}

/** Fetch latest 30 notifications for a user, newest first. */
export async function listNotifications(userId: number): Promise<NotificationRow[]> {
  const [rows] = await pool.execute<NotificationDbRow[]>(
    `SELECT id, user_id, type, title, body, entity_type, entity_id, link, is_read, created_at
     FROM notifications
     WHERE user_id = ?
     ORDER BY created_at DESC
     LIMIT 30`,
    [userId]
  );
  return rows.map(mapRow);
}

/** Mark one notification as read (only if it belongs to the user). */
export async function markRead(notificationId: number, userId: number): Promise<boolean> {
  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?`,
    [notificationId, userId]
  );
  return result.affectedRows > 0;
}

/** Mark all notifications as read for a user. */
export async function markAllRead(userId: number): Promise<void> {
  await pool.execute<ResultSetHeader>(
    `UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0`,
    [userId]
  );
}
