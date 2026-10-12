/**
 * Recommendation scoring constants and types shared by the engine and its UI.
 * The authoritative rules live in ARCHITECTURE.md §6 — keep values in sync with it.
 */

/** Weight of each scoring factor. The factors always sum to 100. */
export const SCORE_WEIGHTS = {
  budgetFit: 30,
  location: 15,
  cuisineVersatility: 15,
  eventTypeFocus: 10,
  capacityFit: 10,
  mealTypeFocus: 10,
  profileCompleteness: 10,
} as const;

export type ScoreFactorKey = keyof typeof SCORE_WEIGHTS;

/** Declaration order; used as the stable tiebreak when choosing which factors to explain. */
export const SCORE_FACTOR_ORDER: readonly ScoreFactorKey[] = [
  'budgetFit',
  'location',
  'cuisineVersatility',
  'eventTypeFocus',
  'capacityFit',
  'mealTypeFocus',
  'profileCompleteness',
];

/** A budget-per-plate up to 15% below the cheapest price still earns partial credit (ARCHITECTURE §6). */
export const BUDGET_FIT_TOLERANCE = 1.15;

/** Maximum number of factors cited in a match explanation. */
export const EXPLAINED_FACTOR_LIMIT = 3;

/** Hard filters, in pipeline order. A missing caterer attribute fails that filter — never assumed. */
export const HARD_FILTER_KEYS = [
  'serviceArea',
  'eventType',
  'capacity',
  'cuisine',
  'mealType',
  'notice',
] as const;
export type HardFilterKey = (typeof HARD_FILTER_KEYS)[number];

/** Per-filter exclusion counts, so the UI can show what relaxing a filter would unlock. */
export type FilterFailureCounts = Record<HardFilterKey, number>;

export const RECOMMENDATION_SORTS = ['score', 'price'] as const;
export type RecommendationSort = (typeof RECOMMENDATION_SORTS)[number];

export type ScoreFactors = Record<ScoreFactorKey, number>;
