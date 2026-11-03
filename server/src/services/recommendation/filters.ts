import { HARD_FILTER_KEYS, daysUntilEvent } from '@caterconnect/shared';
import type { EventRequirements, FilterFailureCounts, HardFilterKey } from '@caterconnect/shared';

import type { RecommendationCandidate } from './types.js';

export function includesCaseInsensitive(values: string[], target: string): boolean {
  const needle = target.toLowerCase();
  return values.some((value) => value.toLowerCase() === needle);
}

/**
 * Every filter the candidate fails (ARCHITECTURE.md §6.2). Missing attributes fail
 * their filter — eligibility must be verifiable, never assumed.
 */
export function failedFilters(
  requirements: EventRequirements,
  candidate: RecommendationCandidate,
  now: Date
): HardFilterKey[] {
  const failed: HardFilterKey[] = [];

  if (!includesCaseInsensitive(candidate.serviceAreas, requirements.city)) failed.push('serviceArea');
  if (!includesCaseInsensitive(candidate.eventTypes, requirements.eventType)) failed.push('eventType');
  if (
    !(candidate.capacityMin <= requirements.guestCount && requirements.guestCount <= candidate.capacityMax)
  ) {
    failed.push('capacity');
  }
  if (!includesCaseInsensitive(candidate.cuisines, requirements.cuisine)) failed.push('cuisine');
  if (!includesCaseInsensitive(candidate.mealTypes, requirements.mealType)) failed.push('mealType');

  if (candidate.advanceNoticeDays !== null) {
    const days = daysUntilEvent(requirements.eventDate, now);
    if (days === null || days < candidate.advanceNoticeDays) failed.push('notice');
  }

  return failed;
}

/**
 * Essential eligibility keys (Category A). Candidates must satisfy these to be eligible:
 * - serviceArea: caterer must legitimately serve the event city
 * - capacity: guest count must be within caterer's capacity range
 * - notice: advance notice must be met if specified
 * Strong preferences (Category B: eventType, cuisine, mealType) influence ranking score.
 */
export const ESSENTIAL_FILTER_KEYS: readonly HardFilterKey[] = ['serviceArea', 'capacity', 'notice'];

/**
 * Splits candidates into eligible and excluded. `filtersFailed` counts each failing filter
 * independently for excluded candidates, so the UI can tell the customer how many caterers
 * each relaxed filter would unlock.
 */
export function applyHardFilters(
  requirements: EventRequirements,
  candidates: RecommendationCandidate[],
  now: Date
): { eligible: RecommendationCandidate[]; filtersFailed: FilterFailureCounts } {
  const filtersFailed = Object.fromEntries(HARD_FILTER_KEYS.map((key) => [key, 0])) as FilterFailureCounts;
  const eligible: RecommendationCandidate[] = [];

  for (const candidate of candidates) {
    const failed = failedFilters(requirements, candidate, now);
    const hasEssentialFailure = failed.some((key) => ESSENTIAL_FILTER_KEYS.includes(key));

    if (!hasEssentialFailure) {
      eligible.push(candidate);
    } else {
      for (const key of failed) filtersFailed[key] += 1;
    }
  }

  return { eligible, filtersFailed };
}
