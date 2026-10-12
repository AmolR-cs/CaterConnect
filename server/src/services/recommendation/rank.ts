import type { ScoreFactors } from '@caterconnect/shared';

import type { RecommendationCandidate } from './types.js';

export interface ScoredCandidate {
  candidate: RecommendationCandidate;
  /** Unrounded sum of the seven factors (0–100). */
  total: number;
  factors: ScoreFactors;
}

/**
 * Ranking order (ARCHITECTURE.md §6.5): score desc → budget fit desc → profile
 * completeness desc → business name asc → id asc. The name comparison uses code-point
 * order (not localeCompare) so results are byte-for-byte deterministic; the id fallback
 * keeps duplicate names stable.
 */
export function compareScored(a: ScoredCandidate, b: ScoredCandidate): number {
  if (a.total !== b.total) return b.total - a.total;
  if (a.factors.budgetFit !== b.factors.budgetFit) return b.factors.budgetFit - a.factors.budgetFit;
  if (a.factors.profileCompleteness !== b.factors.profileCompleteness) {
    return b.factors.profileCompleteness - a.factors.profileCompleteness;
  }
  if (a.candidate.businessName !== b.candidate.businessName) {
    return a.candidate.businessName < b.candidate.businessName ? -1 : 1;
  }
  return a.candidate.id - b.candidate.id;
}

export function rankCandidates(scored: ScoredCandidate[]): ScoredCandidate[] {
  return [...scored].sort(compareScored);
}
