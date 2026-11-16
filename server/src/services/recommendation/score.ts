import { SCORE_FACTOR_ORDER, SCORE_WEIGHTS } from '@caterconnect/shared';
import type { EventRequirements, ScoreFactors } from '@caterconnect/shared';

import { includesCaseInsensitive } from './filters.js';
import type { RecommendationCandidate } from './types.js';

/**
 * Budget fit factor out of 30:
 * - If caterer has no price data (priceMinPp === null): neutral (0)
 * - If priceMinPp * guestCount <= maxBudget: full positive score (30, budget-friendly)
 * - If priceMinPp * guestCount > maxBudget * 1.5: negative score impact (-10, clearly over budget)
 * - If priceMinPp * guestCount > maxBudget but priceMaxPp * guestCount >= maxBudget * 0.5: partial (15, expensive but possible)
 */
export function budgetFitScore(
  pricePerPlateBudget: number,
  priceMinPp: number | null,
  priceMaxPp: number | null
): number;
export function budgetFitScore(
  guestCount: number,
  maxBudget: number,
  priceMinPp: number | null,
  priceMaxPp: number | null
): number;
export function budgetFitScore(
  arg1: number,
  arg2: number | null,
  arg3: number | null,
  arg4?: number | null
): number {
  let guestCount: number;
  let maxBudget: number;
  let priceMinPp: number | null;
  let priceMaxPp: number | null;

  if (arg4 !== undefined) {
    guestCount = arg1;
    maxBudget = arg2 ?? 0;
    priceMinPp = arg3;
    priceMaxPp = arg4;
  } else {
    guestCount = 1;
    maxBudget = arg1;
    priceMinPp = arg2;
    priceMaxPp = arg3;
  }

  // If caterer has no price data (priceMinPp === null): neutral (no score bonus/penalty)
  if (priceMinPp === null) {
    return 0;
  }

  const estimatedMinCost = priceMinPp * guestCount;
  const estimatedMaxCost = priceMaxPp !== null ? priceMaxPp * guestCount : estimatedMinCost;

  // If priceMinPp * guestCount <= maxBudget: full positive score (budget-friendly)
  if (estimatedMinCost <= maxBudget) {
    return SCORE_WEIGHTS.budgetFit;
  }

  // If priceMinPp * guestCount > maxBudget * 1.5: negative score impact (clearly over budget)
  if (estimatedMinCost > maxBudget * 1.5) {
    return -10;
  }

  // If priceMinPp * guestCount > maxBudget but priceMaxPp * guestCount >= maxBudget * 0.5: partial (expensive but possible)
  if (estimatedMinCost > maxBudget && estimatedMaxCost >= maxBudget * 0.5) {
    return SCORE_WEIGHTS.budgetFit / 2;
  }

  return 0;
}

/** Local caterer → 15; otherwise reachable via service areas (hard-filtered) → 9. */
export function locationScore(requirements: EventRequirements, candidate: RecommendationCandidate): number {
  return candidate.baseCity.toLowerCase() === requirements.city.toLowerCase()
    ? SCORE_WEIGHTS.location
    : 9;
}

/**
 * 5 base points + up to 10 for extra cuisines beyond the required one (counts: 1→5, 2→8.33, 3→11.67, ≥4→15).
 * If the caterer does not offer the preferred cuisine, scores 0.
 */
export function cuisineVersatilityScore(
  candidateCuisinesOrCount: string[] | number,
  preferredCuisineOrMatch: string | boolean = true
): number {
  if (typeof candidateCuisinesOrCount === 'number') {
    if (!preferredCuisineOrMatch || candidateCuisinesOrCount < 1) return 0;
    return 5 + (10 * Math.min(candidateCuisinesOrCount - 1, 3)) / 3;
  }
  const cuisines = candidateCuisinesOrCount;
  const preferred = preferredCuisineOrMatch as string;
  const matches = includesCaseInsensitive(cuisines, preferred);
  if (!matches) return 0;
  return 5 + (10 * Math.min(cuisines.length - 1, 3)) / 3;
}

/**
 * Focused specialists rank higher: 1 → 10, 2–3 → 8, 4–6 → 6, ≥7 → 4.
 * If the caterer does not support the required event type, scores 0.
 */
export function eventTypeFocusScore(
  candidateEventTypesOrCount: string[] | number,
  preferredEventTypeOrMatch: string | boolean = true
): number {
  if (typeof candidateEventTypesOrCount === 'number') {
    if (!preferredEventTypeOrMatch || candidateEventTypesOrCount < 1) return 0;
    const count = candidateEventTypesOrCount;
    if (count === 1) return 10;
    if (count <= 3) return 8;
    if (count <= 6) return 6;
    return 4;
  }
  const eventTypes = candidateEventTypesOrCount;
  const preferred = preferredEventTypeOrMatch as string;
  const matches = includesCaseInsensitive(eventTypes, preferred);
  if (!matches) return 0;
  const count = eventTypes.length;
  if (count === 1) return 10;
  if (count <= 3) return 8;
  if (count <= 6) return 6;
  return 4;
}

/** Comfortable zone ratio guest_count / capacity_max ∈ [0.25, 0.90] → 10; edge of capacity → 6. */
export function capacityFitScore(guestCount: number, capacityMax: number): number {
  if (capacityMax <= 0) return 0;
  const ratio = guestCount / capacityMax;
  return ratio >= 0.25 && ratio <= 0.9 ? 10 : 6;
}

/**
 * Meal-type specialists rank higher: 1 → 10, 2–3 → 7, ≥4 → 5.
 * If the caterer does not support the required meal type, scores 0.
 */
export function mealTypeFocusScore(
  candidateMealTypesOrCount: string[] | number,
  preferredMealTypeOrMatch: string | boolean = true
): number {
  if (typeof candidateMealTypesOrCount === 'number') {
    if (!preferredMealTypeOrMatch || candidateMealTypesOrCount < 1) return 0;
    const count = candidateMealTypesOrCount;
    if (count === 1) return 10;
    if (count <= 3) return 7;
    return 5;
  }
  const mealTypes = candidateMealTypesOrCount;
  const preferred = preferredMealTypeOrMatch as string;
  const matches = includesCaseInsensitive(mealTypes, preferred);
  if (!matches) return 0;
  const count = mealTypes.length;
  if (count === 1) return 10;
  if (count <= 3) return 7;
  return 5;
}

/** How many of the 7 profile checks are present (mirrors catererService.profileCompletion). */
export function profileChecksPresent(candidate: RecommendationCandidate): number {
  const checks = [
    Boolean(candidate.tagline),
    Boolean(candidate.intro),
    Boolean(candidate.imagePath),
    candidate.priceMinPp !== null && candidate.priceMaxPp !== null,
    candidate.hasPackages,
    candidate.serviceAreas.length >= 2,
    candidate.advanceNoticeDays !== null,
  ];
  return checks.filter(Boolean).length;
}

/** Fraction of the 7 profile checks present, scaled to 10. */
export function profileCompletenessScore(candidate: RecommendationCandidate): number {
  return (profileChecksPresent(candidate) / 7) * SCORE_WEIGHTS.profileCompleteness;
}

/** Sums all seven factors for one eligible candidate. Returns the raw float total plus its breakdown. */
export function scoreCandidate(
  requirements: EventRequirements,
  candidate: RecommendationCandidate
): { total: number; factors: ScoreFactors } {
  const factors: ScoreFactors = {
    budgetFit: budgetFitScore(
      requirements.guestCount,
      requirements.maxBudget,
      candidate.priceMinPp,
      candidate.priceMaxPp
    ),
    location: locationScore(requirements, candidate),
    cuisineVersatility: cuisineVersatilityScore(candidate.cuisines, requirements.cuisine),
    eventTypeFocus: eventTypeFocusScore(candidate.eventTypes, requirements.eventType),
    capacityFit: capacityFitScore(requirements.guestCount, candidate.capacityMax),
    mealTypeFocus: mealTypeFocusScore(candidate.mealTypes, requirements.mealType),
    profileCompleteness: profileCompletenessScore(candidate),
  };
  const total = SCORE_FACTOR_ORDER.reduce((sum, key) => sum + factors[key], 0);

  return { total, factors };
}
