import { BUDGET_FIT_TOLERANCE, SCORE_FACTOR_ORDER, SCORE_WEIGHTS } from '@caterconnect/shared';
import type { EventRequirements, ScoreFactors } from '@caterconnect/shared';

import type { RecommendationCandidate } from './types.js';

/**
 * Budget fit out of 30 (ARCHITECTURE.md §6.3). Missing pricing scores 0 — never a boost.
 * `pricePerPlateBudget` = max_budget / guest_count.
 */
export function budgetFitScore(
  pricePerPlateBudget: number,
  priceMinPp: number | null,
  priceMaxPp: number | null
): number {
  const max = SCORE_WEIGHTS.budgetFit;
  if (priceMinPp === null || priceMaxPp === null) return 0;

  if (priceMaxPp <= pricePerPlateBudget) return max;

  if (priceMinPp <= pricePerPlateBudget) {
    return max / 2 + (max / 2) * ((pricePerPlateBudget - priceMinPp) / (priceMaxPp - priceMinPp));
  }

  const tolerance = BUDGET_FIT_TOLERANCE * pricePerPlateBudget;
  if (priceMinPp <= tolerance) {
    return (max / 2) * ((tolerance - priceMinPp) / (BUDGET_FIT_TOLERANCE - 1) / pricePerPlateBudget);
  }

  return 0;
}

/** Local caterer → 15; otherwise reachable via service areas (hard-filtered) → 9. */
export function locationScore(requirements: EventRequirements, candidate: RecommendationCandidate): number {
  return candidate.baseCity.toLowerCase() === requirements.city.toLowerCase()
    ? SCORE_WEIGHTS.location
    : 9;
}

/** 5 base points + up to 10 for extra cuisines beyond the required one (counts: 1→5, 2→8.33, 3→11.67, ≥4→15). */
export function cuisineVersatilityScore(offeredCuisineCount: number): number {
  if (offeredCuisineCount < 1) return 0;
  return 5 + (10 * Math.min(offeredCuisineCount - 1, 3)) / 3;
}

/** Focused specialists rank higher: 1 → 10, 2–3 → 8, 4–6 → 6, ≥7 → 4. */
export function eventTypeFocusScore(offeredEventTypeCount: number): number {
  if (offeredEventTypeCount < 1) return 0;
  if (offeredEventTypeCount === 1) return 10;
  if (offeredEventTypeCount <= 3) return 8;
  if (offeredEventTypeCount <= 6) return 6;
  return 4;
}

/** Comfortable zone ratio guest_count / capacity_max ∈ [0.25, 0.90] → 10; edge of capacity → 6. */
export function capacityFitScore(guestCount: number, capacityMax: number): number {
  if (capacityMax <= 0) return 0;
  const ratio = guestCount / capacityMax;
  return ratio >= 0.25 && ratio <= 0.9 ? 10 : 6;
}

/** Meal-type specialists rank higher: 1 → 10, 2–3 → 7, ≥4 → 5. */
export function mealTypeFocusScore(offeredMealTypeCount: number): number {
  if (offeredMealTypeCount < 1) return 0;
  if (offeredMealTypeCount === 1) return 10;
  if (offeredMealTypeCount <= 3) return 7;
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
  const pricePerPlateBudget = requirements.maxBudget / requirements.guestCount;

  const factors: ScoreFactors = {
    budgetFit: budgetFitScore(pricePerPlateBudget, candidate.priceMinPp, candidate.priceMaxPp),
    location: locationScore(requirements, candidate),
    cuisineVersatility: cuisineVersatilityScore(candidate.cuisines.length),
    eventTypeFocus: eventTypeFocusScore(candidate.eventTypes.length),
    capacityFit: capacityFitScore(requirements.guestCount, candidate.capacityMax),
    mealTypeFocus: mealTypeFocusScore(candidate.mealTypes.length),
    profileCompleteness: profileCompletenessScore(candidate),
  };
  const total = SCORE_FACTOR_ORDER.reduce((sum, key) => sum + factors[key], 0);

  return { total, factors };
}
