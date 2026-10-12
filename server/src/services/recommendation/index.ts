import type { EventRequirements, FilterFailureCounts } from '@caterconnect/shared';

import { explainCandidate } from './explain.js';
import { applyHardFilters } from './filters.js';
import { rankCandidates } from './rank.js';
import type { ScoredCandidate } from './rank.js';
import { scoreCandidate } from './score.js';
import type { RecommendationCandidate } from './types.js';

export type { RecommendationCandidate } from './types.js';
export type { ScoredCandidate } from './rank.js';
export { compareScored } from './rank.js';

export interface RankedRecommendation extends ScoredCandidate {
  reasons: string[];
}

export interface RecommendationOutcome {
  results: RankedRecommendation[];
  /** Independent per-filter exclusion counts (a candidate can fail more than one filter). */
  filtersFailed: FilterFailureCounts;
  totalApproved: number;
  totalEligible: number;
}

/**
 * The full engine pipeline (ARCHITECTURE.md §6): hard filters → score → rank → explain.
 * Pure and synchronous — callers supply the candidate pool and the clock, so the same
 * inputs always produce the same output and the whole flow is unit-testable without a DB.
 */
export function recommend(
  requirements: EventRequirements,
  candidates: RecommendationCandidate[],
  now: Date
): RecommendationOutcome {
  const { eligible, filtersFailed } = applyHardFilters(requirements, candidates, now);

  const scored = eligible.map((candidate) => ({
    candidate,
    ...scoreCandidate(requirements, candidate),
  }));

  const results = rankCandidates(scored).map((entry) => ({
    ...entry,
    reasons: explainCandidate(requirements, entry.candidate, entry.factors),
  }));

  return {
    results,
    filtersFailed,
    totalApproved: candidates.length,
    totalEligible: results.length,
  };
}
