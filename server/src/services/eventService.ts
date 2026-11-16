import {
  eventDateWindowError,
  eventRequirementsSchema,
} from '@caterconnect/shared';
import type {
  EventPayload,
  EventQuery,
  EventStatus,
  FilterFailureCounts,
  RecommendationQuery,
  ScoreFactors,
} from '@caterconnect/shared';

import { conflictError, notFoundError, validationError } from '../middleware/errors.js';
import { pool } from '../db/pool.js';
import {
  findAllApprovedCaterers,
  findAttributesForCaterers,
  type CatererAttributes,
  type CatererProfileRow,
} from '../repositories/caterers.js';
import {
  countEnquiriesForEvent,
  deleteEventById,
  findEventById,
  findEventsByCustomer,
  insertEvent,
  updateEventById,
  type EventRow,
} from '../repositories/events.js';
import { hasPackages } from './catererService.js';
import { recommend } from './recommendation/index.js';
import type { RecommendationCandidate } from './recommendation/index.js';

export interface EventDto {
  id: number;
  eventType: string | null;
  eventDate: string | null;
  city: string | null;
  guestCount: number | null;
  cuisine: string | null;
  mealType: string | null;
  maxBudget: number | null;
  additionalNotes: string | null;
  status: EventStatus;
  /** True when every requirement is present — the event can be submitted for recommendations. */
  isComplete: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RecommendationItem {
  catererId: number;
  businessName: string;
  tagline: string | null;
  baseCity: string;
  serviceAreas: string[];
  cuisines: string[];
  eventTypes: string[];
  mealTypes: string[];
  capacityMin: number;
  capacityMax: number;
  priceMinPp: number | null;
  priceMaxPp: number | null;
  estimatedMinCost: number | null;
  estimatedMaxCost: number | null;
  advanceNoticeDays: number | null;
  imagePath: string | null;
  /** Rounded 0–100 relevance match — never a rating. */
  score: number;
  factors: ScoreFactors;
  reasons: string[];
}

export interface RecommendationResult {
  event: EventDto;
  totalApproved: number;
  totalEligible: number;
  filtersFailed: FilterFailureCounts;
  results: RecommendationItem[];
}

const REQUIREMENT_KEYS = [
  'eventType',
  'eventDate',
  'city',
  'guestCount',
  'cuisine',
  'mealType',
  'maxBudget',
] as const;

const STATUS_CHANGE_ERROR = 'An event cannot return to draft once it has been activated.';

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value;
}

/** Non-null requirement values currently stored on the row. */
function rowRequirements(row: EventRow): Record<string, unknown> {
  const fields: Record<string, unknown> = {};
  if (row.event_type !== null) fields.eventType = row.event_type;
  if (row.event_date !== null) fields.eventDate = row.event_date;
  if (row.city !== null) fields.city = row.city;
  if (row.guest_count !== null) fields.guestCount = Number(row.guest_count);
  if (row.cuisine !== null) fields.cuisine = row.cuisine;
  if (row.meal_type !== null) fields.mealType = row.meal_type;
  if (row.max_budget !== null) fields.maxBudget = Number(row.max_budget);
  if (row.additional_notes !== null) fields.additionalNotes = row.additional_notes;
  return fields;
}

/** Non-null requirement values from a payload (used to validate a create-as-ACTIVE). */
function payloadRequirements(payload: EventPayload): Record<string, unknown> {
  const fields: Record<string, unknown> = {};
  for (const key of REQUIREMENT_KEYS) {
    const value = payload[key];
    if (value !== undefined && value !== null) fields[key] = value;
  }
  if (payload.additionalNotes != null) fields.additionalNotes = payload.additionalNotes;
  return fields;
}

/** Applies payload edits on top of a base: `undefined` keeps, `null` clears, a value sets. */
function mergeRequirements(base: Record<string, unknown>, payload: EventPayload): Record<string, unknown> {
  const merged = { ...base };
  for (const key of REQUIREMENT_KEYS) {
    const value = payload[key];
    if (value === undefined) continue;
    if (value === null) delete merged[key];
    else merged[key] = value;
  }
  if (payload.additionalNotes !== undefined) {
    if (payload.additionalNotes === null) delete merged.additionalNotes;
    else merged.additionalNotes = payload.additionalNotes;
  }
  return merged;
}

function dateWindowFields(message: string): { fieldErrors: Record<string, string[]>; formErrors: string[] } {
  return { fieldErrors: { eventDate: [message] }, formErrors: [] };
}

/** Full requirement validation for ACTIVE targets: every requirement present and the date inside the window. */
function assertActivatable(fields: Record<string, unknown>, now: Date): void {
  const parsed = eventRequirementsSchema.safeParse(fields);
  if (!parsed.success) {
    throw validationError(parsed.error.flatten());
  }
  const windowError = eventDateWindowError(parsed.data.eventDate, now);
  if (windowError) {
    throw validationError(dateWindowFields(windowError));
  }
}

export function toEventDto(row: EventRow): EventDto {
  return {
    id: row.id,
    eventType: row.event_type,
    eventDate: row.event_date,
    city: row.city,
    guestCount: row.guest_count,
    cuisine: row.cuisine,
    mealType: row.meal_type,
    maxBudget: row.max_budget,
    additionalNotes: row.additional_notes,
    status: row.status,
    isComplete: eventRequirementsSchema.safeParse(rowRequirements(row)).success,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

async function findOwnedEvent(customerId: number, eventId: number): Promise<EventRow> {
  const row = await findEventById(eventId);
  if (!row || row.customer_id !== customerId) {
    throw notFoundError('Event not found.');
  }
  return row;
}

export async function listEvents(customerId: number, query: EventQuery): Promise<EventDto[]> {
  const rows = await findEventsByCustomer(customerId, query.status);
  return rows.map(toEventDto);
}

export async function getEvent(customerId: number, eventId: number): Promise<EventDto> {
  return toEventDto(await findOwnedEvent(customerId, eventId));
}

/**
 * Creates an event. Drafts may be partial; creating straight as ACTIVE requires the
 * full requirement set. ARCHIVED is not a valid create target.
 */
export async function createEvent(customerId: number, payload: EventPayload): Promise<EventDto> {
  const now = new Date();
  const status: EventStatus = payload.status ?? 'DRAFT';

  if (status === 'ARCHIVED') {
    throw validationError({
      fieldErrors: { status: ['An event cannot be created as archived.'] },
      formErrors: [],
    });
  }
  if (payload.eventDate != null) {
    const windowError = eventDateWindowError(payload.eventDate, now);
    if (windowError) throw validationError(dateWindowFields(windowError));
  }
  if (status === 'ACTIVE') {
    assertActivatable(payloadRequirements(payload), now);
  }

  // Auto-provision a customer_profile for caterer users acting as customers
  await pool.execute(
    'INSERT IGNORE INTO customer_profiles (user_id) VALUES (?)',
    [customerId]
  );

  const id = await insertEvent(customerId, { ...payload, status });
  const row = await findEventById(id);
  return toEventDto(row!);
}

/**
 * Status rules: DRAFT → ACTIVE|ARCHIVED, ACTIVE → ARCHIVED; any other change → 409.
 * Archived events are frozen. ACTIVE events must always hold a complete requirement
 * set, so any edit while the target status is ACTIVE is re-validated in full.
 */
export async function updateEvent(
  customerId: number,
  eventId: number,
  payload: EventPayload
): Promise<EventDto> {
  const row = await findOwnedEvent(customerId, eventId);
  const now = new Date();

  if (row.status === 'ARCHIVED') {
    throw conflictError('Archived events can no longer be edited.');
  }

  const nextStatus: EventStatus = payload.status ?? row.status;
  if (nextStatus !== row.status) {
    const allowed =
      (row.status === 'DRAFT' && (nextStatus === 'ACTIVE' || nextStatus === 'ARCHIVED')) ||
      (row.status === 'ACTIVE' && nextStatus === 'ARCHIVED');
    if (!allowed) throw conflictError(STATUS_CHANGE_ERROR);
  }

  if (payload.eventDate != null) {
    const windowError = eventDateWindowError(payload.eventDate, now);
    if (windowError) throw validationError(dateWindowFields(windowError));
  }
  if (nextStatus === 'ACTIVE') {
    assertActivatable(mergeRequirements(rowRequirements(row), payload), now);
  }

  await updateEventById(eventId, { ...payload, status: nextStatus });
  const updated = await findEventById(eventId);
  return toEventDto(updated!);
}

/** Deletes the event. Blocked once enquiries exist — the FK cascade would destroy them. */
export async function deleteEvent(customerId: number, eventId: number): Promise<{ id: number }> {
  await findOwnedEvent(customerId, eventId);

  const enquiries = await countEnquiriesForEvent(eventId);
  if (enquiries > 0) {
    throw conflictError('This event already has enquiries, so it can no longer be deleted.');
  }

  await deleteEventById(eventId);
  return { id: eventId };
}

function toCandidate(row: CatererProfileRow, attributes: CatererAttributes): RecommendationCandidate {
  const serviceAreas = attributes.serviceAreas.includes(row.base_city)
    ? attributes.serviceAreas
    : [row.base_city, ...attributes.serviceAreas];

  return {
    id: row.user_id,
    businessName: row.business_name,
    baseCity: row.base_city,
    capacityMin: row.capacity_min ?? 0,
    capacityMax: row.capacity_max ?? 0,
    priceMinPp: row.price_min_pp,
    priceMaxPp: row.price_max_pp,
    advanceNoticeDays: row.advance_notice_days,
    tagline: row.tagline,
    intro: row.intro,
    imagePath: row.image_path,
    hasPackages: hasPackages(row.packages),
    serviceAreas,
    cuisines: attributes.cuisines,
    eventTypes: attributes.eventTypes,
    mealTypes: attributes.mealTypes,
  };
}

function toRecommendationItem(
  entry: {
    candidate: RecommendationCandidate;
    total: number;
    factors: ScoreFactors;
    reasons: string[];
  },
  guestCount: number
): RecommendationItem {
  const { candidate } = entry;
  return {
    catererId: candidate.id,
    businessName: candidate.businessName,
    tagline: candidate.tagline,
    baseCity: candidate.baseCity,
    serviceAreas: candidate.serviceAreas,
    cuisines: candidate.cuisines,
    eventTypes: candidate.eventTypes,
    mealTypes: candidate.mealTypes,
    capacityMin: candidate.capacityMin,
    capacityMax: candidate.capacityMax,
    priceMinPp: candidate.priceMinPp,
    priceMaxPp: candidate.priceMaxPp,
    estimatedMinCost: candidate.priceMinPp ? candidate.priceMinPp * guestCount : null,
    estimatedMaxCost: candidate.priceMaxPp ? candidate.priceMaxPp * guestCount : null,
    advanceNoticeDays: candidate.advanceNoticeDays,
    imagePath: candidate.imagePath,
    score: Math.round(entry.total),
    factors: entry.factors,
    reasons: entry.reasons,
  };
}

/** Lowest indicative price first; caterers without pricing go last; equal prices keep rank order. */
function comparePrices(a: RecommendationItem, b: RecommendationItem): number {
  if (a.priceMinPp === null && b.priceMinPp === null) return 0;
  if (a.priceMinPp === null) return 1;
  if (b.priceMinPp === null) return -1;
  return a.priceMinPp - b.priceMinPp;
}

/**
 * Runs the recommendation engine for one ACTIVE event. Sort/minscore are presentation
 * concerns applied after ranking; `score` staying relevance-only (ARCHITECTURE.md §6.7).
 */
export async function getRecommendations(
  customerId: number,
  eventId: number,
  query: RecommendationQuery
): Promise<RecommendationResult> {
  const row = await findOwnedEvent(customerId, eventId);

  if (row.status !== 'ACTIVE') {
    throw conflictError('Recommendations are available once the event has been submitted.');
  }
  const parsed = eventRequirementsSchema.safeParse(rowRequirements(row));
  if (!parsed.success) {
    throw conflictError('This event is missing some requirements. Update it before requesting recommendations.');
  }

  const catererRows = await findAllApprovedCaterers();
  const attributes = await findAttributesForCaterers(catererRows.map((caterer) => caterer.user_id));
  const candidates = catererRows.map((caterer) => toCandidate(caterer, attributes.get(caterer.user_id)!));

  const outcome = recommend(parsed.data, candidates, new Date());

  let results = outcome.results.map((entry) =>
    toRecommendationItem(entry, parsed.data.guestCount)
  );
  const minScore = query.minScore;
  if (minScore !== undefined) {
    results = results.filter((item) => item.score >= minScore);
  }
  if (query.sort === 'price') {
    // Array.prototype.sort is stable, so rank order survives as the price tiebreak.
    results = [...results].sort(comparePrices);
  }

  return {
    event: toEventDto(row),
    totalApproved: outcome.totalApproved,
    totalEligible: outcome.totalEligible,
    filtersFailed: outcome.filtersFailed,
    results,
  };
}
