import type {
  AdminCatererDetail,
  AdminCatererListItem,
  AdminUserItem,
  ModerationHistoryItem,
  ModerationStatus,
  PlatformStats,
  UserRole,
  UserStatus,
} from '@caterconnect/shared';
import type { Pool, PoolConnection, RowDataPacket } from 'mysql2/promise';

import { pool } from '../db/pool.js';
import { findAttributesForCaterers } from './caterers.js';

type Executor = Pool | PoolConnection;

interface CatererAdminRow extends RowDataPacket {
  user_id: number;
  business_name: string;
  owner_name: string;
  owner_email: string;
  owner_phone: string | null;
  base_city: string;
  capacity_min: number;
  capacity_max: number;
  price_min_pp: number | null;
  price_max_pp: number | null;
  moderation_status: ModerationStatus;
  tagline?: string | null;
  intro?: string | null;
  advance_notice_days?: number | null;
  packages?: unknown;
  created_at: Date;
  updated_at: Date;
}

interface ModerationHistoryRow extends RowDataPacket {
  id: number;
  from_status: string | null;
  to_status: string;
  actor_id: number | null;
  actor_name: string | null;
  reason: string | null;
  created_at: Date;
}

export async function findCaterersForModeration(
  status?: ModerationStatus,
  executor: Executor = pool
): Promise<AdminCatererListItem[]> {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (status) {
    conditions.push('cp.moderation_status = ?');
    params.push(status);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [rows] = await executor.query<CatererAdminRow[]>(
    `SELECT cp.user_id, cp.business_name, u.full_name AS owner_name, u.email AS owner_email,
            u.phone AS owner_phone, cp.base_city, cp.capacity_min, cp.capacity_max,
            cp.price_min_pp, cp.price_max_pp, cp.moderation_status,
            cp.created_at, cp.updated_at
       FROM caterer_profiles cp
       JOIN users u ON u.id = cp.user_id
       ${whereClause}
      ORDER BY cp.updated_at DESC`,
    params
  );

  const catererIds = rows.map((r) => r.user_id);
  const attributesMap = await findAttributesForCaterers(catererIds, executor);

  return rows.map((r) => {
    const attr = attributesMap.get(r.user_id) ?? {
      serviceAreas: [],
      cuisines: [],
      eventTypes: [],
      mealTypes: [],
    };
    return {
      userId: r.user_id,
      businessName: r.business_name,
      ownerName: r.owner_name,
      ownerEmail: r.owner_email,
      ownerPhone: r.owner_phone,
      baseCity: r.base_city,
      capacityMin: r.capacity_min,
      capacityMax: r.capacity_max,
      priceMinPp: r.price_min_pp,
      priceMaxPp: r.price_max_pp,
      moderationStatus: r.moderation_status,
      cuisines: attr.cuisines,
      eventTypes: attr.eventTypes,
      mealTypes: attr.mealTypes,
      serviceAreas: attr.serviceAreas,
      createdAt: r.created_at.toISOString(),
      updatedAt: r.updated_at.toISOString(),
    };
  });
}

export async function findCatererForModerationById(
  id: number,
  executor: Executor = pool
): Promise<AdminCatererDetail | null> {
  const [rows] = await executor.query<CatererAdminRow[]>(
    `SELECT cp.user_id, cp.business_name, u.full_name AS owner_name, u.email AS owner_email,
            u.phone AS owner_phone, cp.base_city, cp.capacity_min, cp.capacity_max,
            cp.price_min_pp, cp.price_max_pp, cp.moderation_status,
            cp.tagline, cp.intro, cp.advance_notice_days, cp.packages,
            cp.created_at, cp.updated_at
       FROM caterer_profiles cp
       JOIN users u ON u.id = cp.user_id
      WHERE cp.user_id = ?
      LIMIT 1`,
    [id]
  );

  const row = rows[0];
  if (!row) return null;

  const attributesMap = await findAttributesForCaterers([id], executor);
  const attr = attributesMap.get(id) ?? {
    serviceAreas: [],
    cuisines: [],
    eventTypes: [],
    mealTypes: [],
  };

  const [historyRows] = await executor.query<ModerationHistoryRow[]>(
    `SELECT sh.id, sh.from_status, sh.to_status, sh.actor_id, u.full_name AS actor_name,
            sh.reason, sh.created_at
       FROM status_history sh
  LEFT JOIN users u ON u.id = sh.actor_id
      WHERE sh.entity_type = 'CATERER_PROFILE' AND sh.entity_id = ?
      ORDER BY sh.created_at DESC`,
    [id]
  );

  const history: ModerationHistoryItem[] = historyRows.map((h) => ({
    id: h.id,
    fromStatus: h.from_status,
    toStatus: h.to_status,
    actorId: h.actor_id,
    actorName: h.actor_name,
    reason: h.reason,
    createdAt: h.created_at.toISOString(),
  }));

  let parsedPackages: unknown = row.packages;
  if (typeof parsedPackages === 'string') {
    try {
      parsedPackages = JSON.parse(parsedPackages);
    } catch {
      parsedPackages = [];
    }
  }

  return {
    userId: row.user_id,
    businessName: row.business_name,
    ownerName: row.owner_name,
    ownerEmail: row.owner_email,
    ownerPhone: row.owner_phone,
    baseCity: row.base_city,
    capacityMin: row.capacity_min,
    capacityMax: row.capacity_max,
    priceMinPp: row.price_min_pp,
    priceMaxPp: row.price_max_pp,
    moderationStatus: row.moderation_status,
    tagline: row.tagline ?? null,
    intro: row.intro ?? null,
    advanceNoticeDays: row.advance_notice_days ?? null,
    packages: parsedPackages ?? [],
    cuisines: attr.cuisines,
    eventTypes: attr.eventTypes,
    mealTypes: attr.mealTypes,
    serviceAreas: attr.serviceAreas,
    history,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export async function lockCatererProfileForUpdate(
  id: number,
  connection: PoolConnection
): Promise<{ moderationStatus: ModerationStatus } | null> {
  const [rows] = await connection.query<RowDataPacket[]>(
    `SELECT moderation_status FROM caterer_profiles WHERE user_id = ? FOR UPDATE`,
    [id]
  );
  if (!rows[0]) return null;
  return { moderationStatus: rows[0].moderation_status as ModerationStatus };
}

export async function updateCatererModerationStatus(
  id: number,
  status: ModerationStatus,
  connection: PoolConnection
): Promise<void> {
  await connection.query(
    `UPDATE caterer_profiles SET moderation_status = ? WHERE user_id = ?`,
    [status, id]
  );
}

export async function findUsers(
  role?: UserRole,
  executor: Executor = pool
): Promise<AdminUserItem[]> {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (role) {
    conditions.push('role = ?');
    params.push(role);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [rows] = await executor.query<RowDataPacket[]>(
    `SELECT id, role, email, full_name, phone, status, created_at
       FROM users
       ${whereClause}
      ORDER BY created_at DESC`,
    params
  );

  return rows.map((r) => ({
    id: r.id,
    role: r.role,
    email: r.email,
    fullName: r.full_name,
    phone: r.phone,
    status: r.status,
    createdAt: (r.created_at as Date).toISOString(),
  }));
}

export async function findUserById(
  id: number,
  executor: Executor = pool
): Promise<AdminUserItem | null> {
  const [rows] = await executor.query<RowDataPacket[]>(
    `SELECT id, role, email, full_name, phone, status, created_at FROM users WHERE id = ? LIMIT 1`,
    [id]
  );
  if (!rows[0]) return null;
  return {
    id: rows[0].id,
    role: rows[0].role,
    email: rows[0].email,
    fullName: rows[0].full_name,
    phone: rows[0].phone,
    status: rows[0].status,
    createdAt: (rows[0].created_at as Date).toISOString(),
  };
}

export async function updateUserStatus(
  id: number,
  status: UserStatus,
  executor: Executor = pool
): Promise<void> {
  await executor.query(`UPDATE users SET status = ? WHERE id = ?`, [status, id]);
}

export async function getPlatformStats(executor: Executor = pool): Promise<PlatformStats> {
  const [userCounts] = await executor.query<RowDataPacket[]>(
    `SELECT role, COUNT(*) AS count FROM users GROUP BY role`
  );
  const [eventCounts] = await executor.query<RowDataPacket[]>(
    `SELECT status, COUNT(*) AS count FROM events GROUP BY status`
  );
  const [enquiryCounts] = await executor.query<RowDataPacket[]>(
    `SELECT status, COUNT(*) AS count FROM enquiries GROUP BY status`
  );
  const [quoteCounts] = await executor.query<RowDataPacket[]>(
    `SELECT status, COUNT(*) AS count FROM quotations GROUP BY status`
  );
  const [agreementCounts] = await executor.query<RowDataPacket[]>(
    `SELECT status, COUNT(*) AS count FROM agreements GROUP BY status`
  );
  const [moderationCounts] = await executor.query<RowDataPacket[]>(
    `SELECT moderation_status, COUNT(*) AS count FROM caterer_profiles GROUP BY moderation_status`
  );

  const userMap = new Map(userCounts.map((r) => [r.role, Number(r.count)]));
  const eventMap = new Map(eventCounts.map((r) => [r.status, Number(r.count)]));
  const enquiryMap = new Map(enquiryCounts.map((r) => [r.status, Number(r.count)]));
  const quoteMap = new Map(quoteCounts.map((r) => [r.status, Number(r.count)]));
  const agreementMap = new Map(agreementCounts.map((r) => [r.status, Number(r.count)]));
  const modMap = new Map(moderationCounts.map((r) => [r.moderation_status, Number(r.count)]));

  const totalUsers = (userMap.get('CUSTOMER') ?? 0) + (userMap.get('CATERER') ?? 0) + (userMap.get('ADMIN') ?? 0);
  const totalEvents = (eventMap.get('DRAFT') ?? 0) + (eventMap.get('ACTIVE') ?? 0) + (eventMap.get('ARCHIVED') ?? 0);
  const totalEnquiries = Array.from(enquiryMap.values()).reduce((a, b) => a + b, 0);
  const totalQuotes = Array.from(quoteMap.values()).reduce((a, b) => a + b, 0);
  const totalAgreements = Array.from(agreementMap.values()).reduce((a, b) => a + b, 0);
  const totalCaterers = Array.from(modMap.values()).reduce((a, b) => a + b, 0);

  return {
    users: {
      total: totalUsers,
      customers: userMap.get('CUSTOMER') ?? 0,
      caterers: userMap.get('CATERER') ?? 0,
      admins: userMap.get('ADMIN') ?? 0,
    },
    events: {
      total: totalEvents,
      drafts: eventMap.get('DRAFT') ?? 0,
      active: eventMap.get('ACTIVE') ?? 0,
      archived: eventMap.get('ARCHIVED') ?? 0,
    },
    enquiries: {
      total: totalEnquiries,
      sent: enquiryMap.get('SENT') ?? 0,
      viewed: enquiryMap.get('VIEWED') ?? 0,
      quoted: enquiryMap.get('QUOTED') ?? 0,
      closed: (enquiryMap.get('CLOSED') ?? 0) + (enquiryMap.get('DECLINED') ?? 0) + (enquiryMap.get('WITHDRAWN') ?? 0),
    },
    quotations: {
      total: totalQuotes,
      sent: quoteMap.get('SENT') ?? 0,
      revised: quoteMap.get('REVISED') ?? 0,
      accepted: quoteMap.get('ACCEPTED') ?? 0,
      declined: quoteMap.get('DECLINED') ?? 0,
    },
    agreements: {
      total: totalAgreements,
      accepted: agreementMap.get('ACCEPTED') ?? 0,
      cancelled: agreementMap.get('CANCELLED') ?? 0,
    },
    catererModeration: {
      total: totalCaterers,
      pendingReview: modMap.get('PENDING_REVIEW') ?? 0,
      approved: modMap.get('APPROVED') ?? 0,
      suspended: modMap.get('SUSPENDED') ?? 0,
    },
  };
}
