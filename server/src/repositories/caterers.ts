import type { ModerationStatus } from '@caterconnect/shared';
import type { Pool, PoolConnection, RowDataPacket } from 'mysql2/promise';

import { pool } from '../db/pool.js';

export interface CatererProfileRow extends RowDataPacket {
  user_id: number;
  business_name: string;
  tagline: string | null;
  intro: string | null;
  image_path: string | null;
  base_city: string;
  capacity_min: number | null;
  capacity_max: number | null;
  price_min_pp: number | null;
  price_max_pp: number | null;
  advance_notice_days: number | null;
  /** JSON column — mysql2 hands this back already parsed, so treat as unknown. */
  packages: unknown;
  moderation_status: ModerationStatus;
}

export interface CatererListFilters {
  city?: string;
  cuisine?: string;
  eventType?: string;
  q?: string;
  limit: number;
  offset: number;
}

type Executor = Pool | PoolConnection;

export interface CatererAttributes {
  serviceAreas: string[];
  cuisines: string[];
  eventTypes: string[];
  mealTypes: string[];
}

/** Escapes LIKE wildcards so user input is matched literally. */
function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, '\\$&');
}

function listWhere(filters: Omit<CatererListFilters, 'limit' | 'offset'>): { sql: string; params: unknown[] } {
  const conditions = ["cp.moderation_status = 'APPROVED'", "u.status = 'ACTIVE'"];
  const params: unknown[] = [];

  if (filters.city) {
    conditions.push('(cp.base_city = ? OR EXISTS (SELECT 1 FROM caterer_service_areas sa WHERE sa.caterer_id = cp.user_id AND sa.city = ?))');
    params.push(filters.city, filters.city);
  }
  if (filters.cuisine) {
    conditions.push('EXISTS (SELECT 1 FROM caterer_cuisines cc WHERE cc.caterer_id = cp.user_id AND cc.cuisine = ?)');
    params.push(filters.cuisine);
  }
  if (filters.eventType) {
    conditions.push('EXISTS (SELECT 1 FROM caterer_event_types ce WHERE ce.caterer_id = cp.user_id AND ce.event_type = ?)');
    params.push(filters.eventType);
  }
  if (filters.q) {
    conditions.push('(cp.business_name LIKE ? OR cp.tagline LIKE ?)');
    const pattern = `%${escapeLike(filters.q)}%`;
    params.push(pattern, pattern);
  }

  return { sql: conditions.join(' AND '), params };
}

export async function findApprovedCaterers(
  filters: CatererListFilters,
  executor: Executor = pool
): Promise<CatererProfileRow[]> {
  const where = listWhere(filters);
  const rows = await executor.query<CatererProfileRow[]>(
    `SELECT cp.user_id, cp.business_name, cp.tagline, cp.intro, cp.image_path, cp.base_city,
            cp.capacity_min, cp.capacity_max, cp.price_min_pp, cp.price_max_pp,
            cp.advance_notice_days, cp.packages, cp.moderation_status
       FROM caterer_profiles cp
       JOIN users u ON u.id = cp.user_id
      WHERE ${where.sql}
      ORDER BY cp.business_name ASC
      LIMIT ? OFFSET ?`,
    [...where.params, filters.limit, filters.offset]
  );
  return rows[0];
}

export async function countApprovedCaterers(
  filters: Omit<CatererListFilters, 'limit' | 'offset'>,
  executor: Executor = pool
): Promise<number> {
  const where = listWhere(filters);
  const rows = await executor.query<RowDataPacket[]>(
    `SELECT COUNT(*) AS total
       FROM caterer_profiles cp
       JOIN users u ON u.id = cp.user_id
      WHERE ${where.sql}`,
    where.params
  );
  return Number(rows[0][0]?.total ?? 0);
}

export async function findApprovedCatererById(
  id: number,
  executor: Executor = pool
): Promise<CatererProfileRow | null> {
  const rows = await executor.query<CatererProfileRow[]>(
    `SELECT cp.user_id, cp.business_name, cp.tagline, cp.intro, cp.image_path, cp.base_city,
            cp.capacity_min, cp.capacity_max, cp.price_min_pp, cp.price_max_pp,
            cp.advance_notice_days, cp.packages, cp.moderation_status
       FROM caterer_profiles cp
       JOIN users u ON u.id = cp.user_id
      WHERE cp.user_id = ? AND cp.moderation_status = 'APPROVED' AND u.status = 'ACTIVE'
      LIMIT 1`,
    [id]
  );
  return rows[0][0] ?? null;
}

/** Every APPROVED, active-user caterer — the recommendation engine's candidate pool (no pagination in v1). */
export async function findAllApprovedCaterers(executor: Executor = pool): Promise<CatererProfileRow[]> {
  const rows = await executor.query<CatererProfileRow[]>(
    `SELECT cp.user_id, cp.business_name, cp.tagline, cp.intro, cp.image_path, cp.base_city,
            cp.capacity_min, cp.capacity_max, cp.price_min_pp, cp.price_max_pp,
            cp.advance_notice_days, cp.packages, cp.moderation_status
       FROM caterer_profiles cp
       JOIN users u ON u.id = cp.user_id
      WHERE cp.moderation_status = 'APPROVED' AND u.status = 'ACTIVE'
      ORDER BY cp.user_id ASC`,
    []
  );
  return rows[0];
}

export async function findCatererProfileByUserId(
  userId: number,
  executor: Executor = pool
): Promise<CatererProfileRow | null> {
  const rows = await executor.query<CatererProfileRow[]>(
    `SELECT user_id, business_name, tagline, intro, image_path, base_city,
            capacity_min, capacity_max, price_min_pp, price_max_pp,
            advance_notice_days, packages, moderation_status
       FROM caterer_profiles
      WHERE user_id = ?
      LIMIT 1`,
    [userId]
  );
  return rows[0][0] ?? null;
}

/** Loads the four attribute lists for the given caterer ids (batched, parameterized). */
export async function findAttributesForCaterers(
  catererIds: number[],
  executor: Executor = pool
): Promise<Map<number, CatererAttributes>> {
  const result = new Map<number, CatererAttributes>();
  if (catererIds.length === 0) return result;
  for (const id of catererIds) {
    result.set(id, { serviceAreas: [], cuisines: [], eventTypes: [], mealTypes: [] });
  }

  const placeholders = catererIds.map(() => '?').join(', ');

  const junctions: {
    table: 'caterer_service_areas' | 'caterer_cuisines' | 'caterer_event_types' | 'caterer_meal_types';
    column: 'city' | 'cuisine' | 'event_type' | 'meal_type';
    key: keyof CatererAttributes;
  }[] = [
    { table: 'caterer_service_areas', column: 'city', key: 'serviceAreas' },
    { table: 'caterer_cuisines', column: 'cuisine', key: 'cuisines' },
    { table: 'caterer_event_types', column: 'event_type', key: 'eventTypes' },
    { table: 'caterer_meal_types', column: 'meal_type', key: 'mealTypes' },
  ];

  for (const junction of junctions) {
    const rows = await executor.query<RowDataPacket[]>(
      `SELECT caterer_id, ${junction.column} AS value FROM ${junction.table} WHERE caterer_id IN (${placeholders}) ORDER BY ${junction.column} ASC`,
      catererIds
    );
    for (const row of rows[0]) {
      const attributes = result.get(row.caterer_id);
      if (attributes) {
        (attributes[junction.key] as string[]).push(String(row.value));
      }
    }
  }

  return result;
}

export interface UpdateCatererProfileData {
  businessName: string;
  tagline: string | null;
  intro: string | null;
  imagePath?: string | null;
  baseCity: string;
  capacityMin: number | null;
  capacityMax: number | null;
  priceMinPp: number | null;
  priceMaxPp: number | null;
  advanceNoticeDays: number | null;
  packages: unknown;
}

export async function updateCatererImagePath(userId: number, imagePath: string | null): Promise<void> {
  await pool.query('UPDATE caterer_profiles SET image_path = ? WHERE user_id = ?', [imagePath, userId]);
}

function replaceJunction(
  connection: PoolConnection,
  table: 'caterer_service_areas' | 'caterer_cuisines' | 'caterer_event_types' | 'caterer_meal_types',
  column: 'city' | 'cuisine' | 'event_type' | 'meal_type',
  catererId: number,
  values: string[]
): Promise<void> {
  return (async () => {
    await connection.query(`DELETE FROM ${table} WHERE caterer_id = ?`, [catererId]);
    if (values.length === 0) return;
    const placeholders = values.map(() => '(?, ?)').join(', ');
    const params = values.flatMap((value) => [catererId, value]);
    await connection.query(`INSERT INTO ${table} (caterer_id, ${column}) VALUES ${placeholders}`, params);
  })();
}

/**
 * Updates the profile row and replaces all junction attributes inside the given
 * transaction. moderation_status is intentionally never written here — only
 * admins change review state (ARCHITECTURE.md §5).
 */
export async function updateCatererProfileWithAttributes(
  userId: number,
  data: UpdateCatererProfileData,
  attributes: CatererAttributes,
  connection: PoolConnection
): Promise<void> {
  const hasImage = data.imagePath !== undefined;
  const params: unknown[] = [
    data.businessName,
    data.tagline,
    data.intro,
    data.baseCity,
    data.capacityMin,
    data.capacityMax,
    data.priceMinPp,
    data.priceMaxPp,
    data.advanceNoticeDays,
    data.packages == null ? null : JSON.stringify(data.packages),
  ];
  if (hasImage) {
    params.push(data.imagePath);
  }
  params.push(userId);

  await connection.query(
    `UPDATE caterer_profiles
        SET business_name = ?, tagline = ?, intro = ?, base_city = ?,
            capacity_min = ?, capacity_max = ?, price_min_pp = ?, price_max_pp = ?,
            advance_notice_days = ?, packages = ?${hasImage ? ', image_path = ?' : ''}
      WHERE user_id = ?`,
    params
  );

  await replaceJunction(connection, 'caterer_service_areas', 'city', userId, attributes.serviceAreas);
  await replaceJunction(connection, 'caterer_cuisines', 'cuisine', userId, attributes.cuisines);
  await replaceJunction(connection, 'caterer_event_types', 'event_type', userId, attributes.eventTypes);
  await replaceJunction(connection, 'caterer_meal_types', 'meal_type', userId, attributes.mealTypes);
}
