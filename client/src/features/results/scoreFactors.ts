import { SCORE_FACTOR_ORDER, SCORE_WEIGHTS } from '@caterconnect/shared';
import type { ScoreFactorKey, ScoreFactors } from '@caterconnect/shared';

/** Factor names as documented in ARCHITECTURE.md §6.3 — labels only, nothing is scored here. */
const FACTOR_LABELS: Record<ScoreFactorKey, string> = {
  budgetFit: 'Budget fit',
  location: 'Location',
  cuisineVersatility: 'Cuisine versatility',
  eventTypeFocus: 'Event-type focus',
  capacityFit: 'Capacity fit',
  mealTypeFocus: 'Meal-type focus',
  profileCompleteness: 'Profile completeness',
};

export interface FactorRow {
  key: ScoreFactorKey;
  label: string;
  /** Points the server awarded for this factor. */
  awarded: number;
  /** Documented factor weight — used only as a display denominator. */
  max: number;
}

/** Turns the server's `factors` payload into display rows, in documented factor order. */
export function buildFactorRows(factors: ScoreFactors): FactorRow[] {
  return SCORE_FACTOR_ORDER.map((key) => ({
    key,
    label: FACTOR_LABELS[key],
    awarded: factors[key],
    max: SCORE_WEIGHTS[key],
  }));
}

/** The engine returns raw floats; display them to at most one decimal without changing them. */
export function formatFactorPoints(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}
