import type { CatererProfileInput, CatererQuery, ModerationStatus } from '@caterconnect/shared';
import { DISCOVERY_CONSTRAINTS } from '@caterconnect/shared';

import {
  countApprovedCaterers,
  findApprovedCatererById,
  findApprovedCaterers,
  findAttributesForCaterers,
  findCatererProfileByUserId,
  updateCatererProfileWithAttributes,
  type CatererAttributes,
  type CatererProfileRow,
} from '../repositories/caterers.js';
import { conflictError, notFoundError } from '../middleware/errors.js';
import { pool, withTransaction } from '../db/pool.js';
import { appendStatusHistory } from '../repositories/enquiries.js';

export interface PackageSummary {
  name: string;
  pricePerPlate?: number;
  highlights?: string[];
}

export interface ProfileChecklistItem {
  key: string;
  label: string;
  completed: boolean;
  help: string;
}

export interface PublicCaterer {
  id: number;
  businessName: string;
  tagline: string | null;
  baseCity: string;
  serviceAreas: string[];
  cuisines: string[];
  eventTypes: string[];
  mealTypes: string[];
  capacityMin: number | null;
  capacityMax: number | null;
  priceMinPp: number | null;
  priceMaxPp: number | null;
  advanceNoticeDays: number | null;
  imagePath: string | null;
}

export interface PublicCatererDetail extends PublicCaterer {
  intro: string | null;
  packages: PackageSummary[];
}

export interface OwnCatererProfile extends PublicCatererDetail {
  moderationStatus: ModerationStatus;
  moderationReason: string | null;
  profileCompletion: number;
  profileChecklist: ProfileChecklistItem[];
}

export interface CatererListResult {
  items: PublicCaterer[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

function parsePackages(raw: unknown): PackageSummary[] {
  if (!raw) return [];
  // mysql2 returns JSON columns already parsed; older rows may still be strings.
  let parsed: unknown = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  return Array.isArray(parsed) ? (parsed as PackageSummary[]) : [];
}

/** True only when at least one package is listed (an empty array counts as missing). */
export function hasPackages(raw: unknown): boolean {
  return parsePackages(raw).length > 0;
}

function toPublicCaterer(row: CatererProfileRow, attributes: CatererAttributes): PublicCaterer {
  return {
    id: row.user_id,
    businessName: row.business_name,
    tagline: row.tagline,
    baseCity: row.base_city,
    serviceAreas: attributes.serviceAreas,
    cuisines: attributes.cuisines,
    eventTypes: attributes.eventTypes,
    mealTypes: attributes.mealTypes,
    capacityMin: row.capacity_min,
    capacityMax: row.capacity_max,
    priceMinPp: row.price_min_pp,
    priceMaxPp: row.price_max_pp,
    advanceNoticeDays: row.advance_notice_days,
    imagePath: row.image_path,
  };
}

function toDetail(row: CatererProfileRow, attributes: CatererAttributes): PublicCatererDetail {
  return {
    ...toPublicCaterer(row, attributes),
    intro: row.intro,
    packages: parsePackages(row.packages),
  };
}

/**
 * Fraction of profile elements present, matching the recommendation engine's
 * completeness factor inputs (ARCHITECTURE.md §6.3). 0–100, rounded.
 */
export function profileCompletion(row: CatererProfileRow, attributes: CatererAttributes): number {
  const checks = [
    Boolean(row.tagline),
    Boolean(row.intro),
    Boolean(row.image_path),
    row.price_min_pp != null && row.price_max_pp != null,
    hasPackages(row.packages),
    attributes.serviceAreas.length >= 2,
    row.advance_notice_days != null,
  ];
  const present = checks.filter(Boolean).length;
  return Math.round((present / checks.length) * 100);
}

export async function listCaterers(query: CatererQuery): Promise<CatererListResult> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? DISCOVERY_CONSTRAINTS.defaultPageSize;

  const filters = {
    city: query.city,
    cuisine: query.cuisine,
    eventType: query.eventType,
    q: query.q && query.q !== '' ? query.q : undefined,
  };

  const [rows, total] = await Promise.all([
    findApprovedCaterers({ ...filters, limit: pageSize, offset: (page - 1) * pageSize }),
    countApprovedCaterers(filters),
  ]);

  const attributes = await findAttributesForCaterers(rows.map((row) => row.user_id));

  return {
    items: rows.map((row) => toPublicCaterer(row, attributes.get(row.user_id)!)),
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getCaterer(id: number): Promise<PublicCatererDetail> {
  const row = await findApprovedCatererById(id);
  if (!row) {
    throw notFoundError('This caterer profile is not available.');
  }
  const attributes = await findAttributesForCaterers([id]);
  return toDetail(row, attributes.get(id)!);
}

export function buildProfileChecklist(
  row: CatererProfileRow,
  attributes: CatererAttributes
): ProfileChecklistItem[] {
  const hasCapacity =
    row.capacity_min != null &&
    row.capacity_max != null &&
    !(row.capacity_min === 1 && row.capacity_max === 1 && row.intro == null);

  return [
    {
      key: 'tagline',
      label: 'Business tagline',
      completed: Boolean(row.tagline),
      help: 'Add a short punchy tagline summarizing your culinary style.',
    },
    {
      key: 'intro',
      label: 'Introduction story',
      completed: Boolean(row.intro),
      help: 'Describe your background, specialty dishes, and catering history.',
    },
    {
      key: 'imagePath',
      label: 'Business / food cover photo',
      completed: Boolean(row.image_path),
      help: 'Upload an image showcasing your catering setup or signature platters.',
    },
    {
      key: 'capacity',
      label: 'Guest capacity range',
      completed: hasCapacity,
      help: 'Set minimum and maximum guest counts you can comfortably cater.',
    },
    {
      key: 'pricing',
      label: 'Price range per plate',
      completed: row.price_min_pp != null && row.price_max_pp != null,
      help: 'Set your starting and top-end per-plate rates.',
    },
    {
      key: 'serviceAreas',
      label: 'Service coverage areas',
      completed: attributes.serviceAreas.length >= 1,
      help: 'List the cities where your catering team operates.',
    },
    {
      key: 'cuisines',
      label: 'Supported cuisines',
      completed: attributes.cuisines.length >= 1,
      help: 'Select the cuisines your kitchen specializes in.',
    },
    {
      key: 'advanceNotice',
      label: 'Advance booking notice',
      completed: row.advance_notice_days != null,
      help: 'Specify minimum days needed to prepare for an event.',
    },
    {
      key: 'packages',
      label: 'Sample menus & packages',
      completed: hasPackages(row.packages),
      help: 'Add at least one sample buffet, thali, or banquet package.',
    },
  ];
}

export async function getOwnProfile(userId: number): Promise<OwnCatererProfile> {
  const row = await findCatererProfileByUserId(userId);
  if (!row) {
    throw notFoundError('Caterer profile not found.');
  }
  const attributes = await findAttributesForCaterers([userId]);
  const userAttrs = attributes.get(userId)!;
  const checklist = buildProfileChecklist(row, userAttrs);
  const completedChecks = checklist.filter((c) => c.completed).length;
  const completionPercentage = Math.round((completedChecks / checklist.length) * 100);

  const [historyRows] = await pool.query<import('mysql2/promise').RowDataPacket[]>(
    `SELECT reason, to_status FROM status_history
      WHERE entity_type = 'CATERER_PROFILE' AND entity_id = ?
      ORDER BY id DESC LIMIT 1`,
    [userId]
  );
  const moderationReason = (historyRows[0]?.reason as string) ?? null;

  return {
    ...toDetail(row, userAttrs),
    moderationStatus: row.moderation_status,
    moderationReason,
    profileCompletion: completionPercentage,
    profileChecklist: checklist,
  };
}

export async function updateOwnProfile(userId: number, input: CatererProfileInput): Promise<OwnCatererProfile> {
  await withTransaction(async (connection) => {
    await updateCatererProfileWithAttributes(
      userId,
      {
        businessName: input.businessName,
        tagline: input.tagline ?? null,
        intro: input.intro ?? null,
        imagePath: input.imagePath,
        baseCity: input.baseCity,
        capacityMin: input.capacityMin,
        capacityMax: input.capacityMax,
        priceMinPp: input.priceMinPp ?? null,
        priceMaxPp: input.priceMaxPp ?? null,
        advanceNoticeDays: input.advanceNoticeDays ?? null,
        packages: input.packages ?? null,
      },
      {
        serviceAreas: [...new Set(input.serviceAreas)],
        cuisines: [...new Set(input.cuisines)],
        eventTypes: [...new Set(input.eventTypes)],
        mealTypes: [...new Set(input.mealTypes)],
      } satisfies CatererAttributes,
      connection
    );
  });

  return getOwnProfile(userId);
}

export async function resubmitOwnProfile(userId: number): Promise<OwnCatererProfile> {
  const row = await findCatererProfileByUserId(userId);
  if (!row) {
    throw notFoundError('Caterer profile not found.');
  }

  if (row.moderation_status !== 'SUSPENDED') {
    throw conflictError(
      `Only suspended profiles can be resubmitted for review. Current status is ${row.moderation_status}.`
    );
  }

  await withTransaction(async (connection) => {
    await connection.query(
      `UPDATE caterer_profiles SET moderation_status = 'PENDING_REVIEW' WHERE user_id = ?`,
      [userId]
    );
    await appendStatusHistory(
      'CATERER_PROFILE',
      userId,
      'SUSPENDED',
      'PENDING_REVIEW',
      userId,
      connection,
      'Profile resubmitted by caterer for review.'
    );
  });

  return getOwnProfile(userId);
}
