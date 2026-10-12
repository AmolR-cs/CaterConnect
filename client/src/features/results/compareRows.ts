import type { ScoreFactors } from '@caterconnect/shared';

import type { RecommendationItem } from '../../lib/events';
import { formatCapacity, formatLeadTimeForEvent, formatPriceRange } from '../discovery/format';

/** Comparison is a results-page capability (PRD §5.5), so it lives in `features/results/`. */
export const MAX_COMPARE = 3;

export type CompareCell =
  | { kind: 'text'; text: string }
  | { kind: 'missing' }
  | { kind: 'score'; score: number }
  | { kind: 'reasons'; items: string[] }
  | { kind: 'factors'; factors: ScoreFactors };

export interface CompareRow {
  key: string;
  label: string;
  cells: CompareCell[];
}

function listCell(values: string[]): CompareCell {
  return values.length > 0 ? { kind: 'text', text: values.join(', ') } : { kind: 'missing' };
}

/**
 * Builds comparison rows from data the recommendations API already returned. The engine's
 * scores, factors and reasons are passed through untouched, and any attribute a caterer has
 * not published is reported as not listed rather than guessed.
 */
export function buildCompareRows(
  items: RecommendationItem[],
  daysUntilEvent: number | null
): CompareRow[] {
  const definitions: { key: string; label: string; cell: (item: RecommendationItem) => CompareCell }[] = [
    { key: 'score', label: 'Match score', cell: (item) => ({ kind: 'score', score: item.score }) },
    {
      key: 'reasons',
      label: 'Why this match',
      cell: (item) =>
        item.reasons.length > 0
          ? { kind: 'reasons', items: item.reasons }
          : { kind: 'text', text: 'No factor scored above zero' },
    },
    {
      key: 'factors',
      label: 'Score breakdown',
      cell: (item) => ({ kind: 'factors', factors: item.factors }),
    },
    { key: 'baseCity', label: 'Based in', cell: (item) => ({ kind: 'text', text: item.baseCity }) },
    { key: 'serviceAreas', label: 'Service areas', cell: (item) => listCell(item.serviceAreas) },
    {
      key: 'capacity',
      label: 'Guest capacity',
      cell: (item) => ({ kind: 'text', text: formatCapacity(item) }),
    },
    {
      key: 'price',
      label: 'Indicative price',
      cell: (item) => ({ kind: 'text', text: formatPriceRange(item.priceMinPp, item.priceMaxPp) }),
    },
    { key: 'cuisines', label: 'Cuisines', cell: (item) => listCell(item.cuisines) },
    { key: 'eventTypes', label: 'Event types', cell: (item) => listCell(item.eventTypes) },
    { key: 'mealTypes', label: 'Meal types', cell: (item) => listCell(item.mealTypes) },
    {
      key: 'leadTime',
      label: 'Booking lead time',
      cell: (item) => ({
        kind: 'text',
        text: formatLeadTimeForEvent(item.advanceNoticeDays, daysUntilEvent),
      }),
    },
  ];

  return definitions.map(({ key, label, cell }) => ({ key, label, cells: items.map(cell) }));
}
