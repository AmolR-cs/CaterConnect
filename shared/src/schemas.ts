import { z } from 'zod';

import {
  CITIES,
  CUISINES,
  EVENT_STATUSES,
  EVENT_TYPES,
  MEAL_TYPES,
} from './enums.js';
import { RECOMMENDATION_SORTS } from './scoring.js';

/** Domain option schemas, reused by client forms and server validation. */
export const citySchema = z.enum(CITIES);
export const cuisineSchema = z.enum(CUISINES);
export const eventTypeSchema = z.enum(EVENT_TYPES);
export const mealTypeSchema = z.enum(MEAL_TYPES);

/** Business constraints for event requirements (see PRD §5.4). */
export const EVENT_CONSTRAINTS = {
  minGuests: 10,
  maxGuests: 5000,
  minBudget: 1000,
  maxBudget: 10_000_000,
  maxDaysAhead: 730,
  maxNotesLength: 1000,
} as const;

/**
 * Individual requirement fields. Date format only — the "not in the past / within the
 * allowed window" rules live in the service layer with an injectable clock (eventDates.ts).
 */
export const eventDateField = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the YYYY-MM-DD date format');
export const guestCountField = z
  .number()
  .int()
  .min(EVENT_CONSTRAINTS.minGuests)
  .max(EVENT_CONSTRAINTS.maxGuests);
export const maxBudgetField = z
  .number()
  .int()
  .min(EVENT_CONSTRAINTS.minBudget)
  .max(EVENT_CONSTRAINTS.maxBudget);
export const additionalNotesField = z.string().max(EVENT_CONSTRAINTS.maxNotesLength);

/** Full requirements — used when an event becomes ACTIVE and when the engine validates input. */
export const eventRequirementsSchema = z.object({
  eventType: eventTypeSchema,
  eventDate: eventDateField,
  city: citySchema,
  guestCount: guestCountField,
  cuisine: cuisineSchema,
  mealType: mealTypeSchema,
  maxBudget: maxBudgetField,
  additionalNotes: additionalNotesField.optional(),
});

export type EventRequirements = z.infer<typeof eventRequirementsSchema>;

/**
 * Create/update payload for an event. Every requirement is optional so partially
 * filled DRAFTs can be persisted; completeness is enforced by the service before
 * an event may become ACTIVE. `undefined` skips a field, `null` clears it.
 */
export const eventPayloadSchema = z.object({
  eventType: eventTypeSchema.nullable().optional(),
  eventDate: eventDateField.nullable().optional(),
  city: citySchema.nullable().optional(),
  guestCount: guestCountField.nullable().optional(),
  cuisine: cuisineSchema.nullable().optional(),
  mealType: mealTypeSchema.nullable().optional(),
  maxBudget: maxBudgetField.nullable().optional(),
  additionalNotes: additionalNotesField.nullable().optional(),
  status: z.enum(EVENT_STATUSES).optional(),
});

export type EventPayload = z.infer<typeof eventPayloadSchema>;

export const eventQuerySchema = z.object({
  status: z.enum(EVENT_STATUSES).optional(),
});

export type EventQuery = z.infer<typeof eventQuerySchema>;

export const recommendationQuerySchema = z.object({
  sort: z.enum(RECOMMENDATION_SORTS).default('score'),
  minScore: z.coerce.number().int().min(0).max(100).optional(),
});

export type RecommendationQuery = z.infer<typeof recommendationQuerySchema>;
