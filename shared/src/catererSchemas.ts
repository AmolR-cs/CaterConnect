import { z } from 'zod';

import { citySchema, cuisineSchema, eventTypeSchema, mealTypeSchema } from './schemas.js';

/** Discovery query constraints (GET /api/caterers). Query params arrive as strings, so numbers coerce. */
export const DISCOVERY_CONSTRAINTS = {
  maxQueryLength: 80,
  minPageSize: 3,
  maxPageSize: 24,
  defaultPageSize: 9,
  maxPage: 100,
} as const;

export const catererQuerySchema = z.object({
  city: citySchema.optional(),
  cuisine: cuisineSchema.optional(),
  eventType: eventTypeSchema.optional(),
  q: z
    .string()
    .trim()
    .max(DISCOVERY_CONSTRAINTS.maxQueryLength, `Search must be at most ${DISCOVERY_CONSTRAINTS.maxQueryLength} characters`)
    .optional(),
  page: z.coerce.number().int().min(1, 'Page must be at least 1').max(DISCOVERY_CONSTRAINTS.maxPage).optional(),
  pageSize: z.coerce
    .number()
    .int()
    .min(DISCOVERY_CONSTRAINTS.minPageSize)
    .max(DISCOVERY_CONSTRAINTS.maxPageSize)
    .optional(),
});

export type CatererQuery = z.infer<typeof catererQuerySchema>;

/** Business profile constraints for the caterer workspace (PRD §5.9 / ARCHITECTURE.md §5). */
export const CATERER_PROFILE_CONSTRAINTS = {
  businessNameMin: 2,
  businessNameMax: 160,
  taglineMax: 200,
  introMax: 2000,
  capacityMax: 5000,
  priceMax: 100_000,
  noticeDaysMax: 365,
  maxPackages: 10,
  packageHighlightsMax: 8,
  highlightMax: 80,
} as const;

const optionalInt = (max: number) => z.number().int().min(0).max(max).nullable().optional();

const packageSchema = z.object({
  name: z.string().trim().min(1, 'Enter a package name').max(80),
  pricePerPlate: z.number().int().min(0).max(CATERER_PROFILE_CONSTRAINTS.priceMax).optional(),
  highlights: z
    .array(z.string().trim().min(1).max(CATERER_PROFILE_CONSTRAINTS.highlightMax))
    .max(CATERER_PROFILE_CONSTRAINTS.packageHighlightsMax)
    .optional(),
});

export const catererProfileSchema = z
  .object({
    businessName: z
      .string()
      .trim()
      .min(CATERER_PROFILE_CONSTRAINTS.businessNameMin, 'Enter your business name')
      .max(CATERER_PROFILE_CONSTRAINTS.businessNameMax),
    tagline: z.string().trim().max(CATERER_PROFILE_CONSTRAINTS.taglineMax).nullable().optional(),
    intro: z.string().trim().max(CATERER_PROFILE_CONSTRAINTS.introMax).nullable().optional(),
    baseCity: citySchema,
    serviceAreas: z.array(citySchema).max(citySchema.options.length),
    cuisines: z.array(cuisineSchema).max(cuisineSchema.options.length),
    eventTypes: z.array(eventTypeSchema).max(eventTypeSchema.options.length),
    mealTypes: z.array(mealTypeSchema).max(mealTypeSchema.options.length),
    capacityMin: z
      .number()
      .int()
      .min(1, 'Capacity must be at least 1')
      .max(CATERER_PROFILE_CONSTRAINTS.capacityMax),
    capacityMax: z
      .number()
      .int()
      .min(1, 'Capacity must be at least 1')
      .max(CATERER_PROFILE_CONSTRAINTS.capacityMax),
    priceMinPp: optionalInt(CATERER_PROFILE_CONSTRAINTS.priceMax),
    priceMaxPp: optionalInt(CATERER_PROFILE_CONSTRAINTS.priceMax),
    advanceNoticeDays: optionalInt(CATERER_PROFILE_CONSTRAINTS.noticeDaysMax),
    imagePath: z.string().trim().max(500).nullable().optional(),
    packages: z.array(packageSchema).max(CATERER_PROFILE_CONSTRAINTS.maxPackages).nullable().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.capacityMax < value.capacityMin) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['capacityMax'],
        message: 'Maximum capacity must be greater than or equal to minimum capacity',
      });
    }
    if (value.priceMinPp != null && value.priceMaxPp != null && value.priceMaxPp < value.priceMinPp) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['priceMaxPp'],
        message: 'Maximum price must be greater than or equal to minimum price',
      });
    }
  });

export type CatererProfileInput = z.infer<typeof catererProfileSchema>;
