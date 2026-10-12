// @vitest-environment node
import { describe, expect, it } from 'vitest';

import type { RecommendationItem } from '../src/lib/events';
import { formatLeadTime, formatLeadTimeForEvent } from '../src/features/discovery/format';
import { buildCompareRows } from '../src/features/results/compareRows';
import { buildFactorRows, formatFactorPoints } from '../src/features/results/scoreFactors';
import type { CompareCell } from '../src/features/results/compareRows';

const FACTORS = {
  budgetFit: 24,
  location: 15,
  cuisineVersatility: 8.333333333333334,
  eventTypeFocus: 10,
  capacityFit: 10,
  mealTypeFocus: 7,
  profileCompleteness: 8.571428571428571,
};

const ITEM: RecommendationItem = {
  catererId: 11,
  businessName: 'Royal Feast Caterers',
  tagline: 'Mughlai specialists',
  baseCity: 'Pune',
  serviceAreas: ['Pune', 'Mumbai'],
  cuisines: ['North Indian', 'Mughlai'],
  eventTypes: ['Wedding'],
  mealTypes: ['Vegetarian'],
  capacityMin: 50,
  capacityMax: 500,
  priceMinPp: 400,
  priceMaxPp: 800,
  advanceNoticeDays: 15,
  imagePath: null,
  score: 82,
  factors: FACTORS,
  reasons: ['Serves events in Pune', 'Offers North Indian catering'],
};

const SPARSE_ITEM: RecommendationItem = {
  ...ITEM,
  catererId: 12,
  businessName: 'Green Leaf Kitchen',
  eventTypes: [],
  mealTypes: [],
  serviceAreas: [],
  priceMinPp: null,
  priceMaxPp: null,
  advanceNoticeDays: null,
  reasons: [],
  score: 41,
};

function cellAt(rows: ReturnType<typeof buildCompareRows>, key: string, index: number): CompareCell {
  const row = rows.find((candidate) => candidate.key === key);
  if (!row) throw new Error(`No comparison row with key "${key}"`);
  return row.cells[index];
}

describe('lead time wording', () => {
  it('reports a missing lead time instead of inventing one', () => {
    expect(formatLeadTime(null)).toBe('Lead time not listed');
  });

  it('pluralises a single day correctly', () => {
    expect(formatLeadTime(1)).toBe("1 day's notice");
    expect(formatLeadTime(15)).toBe("15 days' notice");
  });

  it('states the event date alongside the lead time when both are known', () => {
    expect(formatLeadTimeForEvent(15, 61)).toBe("15 days' notice · 61 days until your event");
    expect(formatLeadTimeForEvent(15, 1)).toBe("15 days' notice · 1 day until your event");
  });

  it('falls back gracefully when either figure is unknown', () => {
    expect(formatLeadTimeForEvent(15, null)).toBe("15 days' notice");
    expect(formatLeadTimeForEvent(null, 61)).toBe('Lead time not listed · 61 days until your event');
  });
});

describe('factor breakdown rows', () => {
  it('lists the seven documented factors with their weights as denominators', () => {
    expect(buildFactorRows(FACTORS).map((row) => [row.label, row.max])).toEqual([
      ['Budget fit', 30],
      ['Location', 15],
      ['Cuisine versatility', 15],
      ['Event-type focus', 10],
      ['Capacity fit', 10],
      ['Meal-type focus', 10],
      ['Profile completeness', 10],
    ]);
  });

  it('passes the server-awarded points through unchanged', () => {
    const rows = buildFactorRows(FACTORS);
    expect(rows[0].awarded).toBe(24);
    expect(rows[2].awarded).toBe(8.333333333333334);
  });

  it('rounds fractional points for display only', () => {
    expect(formatFactorPoints(24)).toBe('24');
    expect(formatFactorPoints(8.333333333333334)).toBe('8.3');
  });
});

describe('comparison rows', () => {
  it('builds one cell per caterer, in the order given', () => {
    const rows = buildCompareRows([ITEM, SPARSE_ITEM], 61);
    for (const row of rows) {
      expect(row.cells).toHaveLength(2);
    }
    expect(rows.map((row) => row.label)).toEqual([
      'Match score',
      'Why this match',
      'Score breakdown',
      'Based in',
      'Service areas',
      'Guest capacity',
      'Indicative price',
      'Cuisines',
      'Event types',
      'Meal types',
      'Booking lead time',
    ]);
  });

  it('reproduces the server score and factors exactly', () => {
    const rows = buildCompareRows([ITEM], 61);
    expect(cellAt(rows, 'score', 0)).toEqual({ kind: 'score', score: 82 });
    expect(cellAt(rows, 'factors', 0)).toEqual({ kind: 'factors', factors: FACTORS });
    expect(cellAt(rows, 'reasons', 0)).toEqual({
      kind: 'reasons',
      items: ['Serves events in Pune', 'Offers North Indian catering'],
    });
  });

  it('reports unpublished attributes as not listed rather than blank', () => {
    const rows = buildCompareRows([ITEM, SPARSE_ITEM], 61);
    expect(cellAt(rows, 'eventTypes', 1)).toEqual({ kind: 'missing' });
    expect(cellAt(rows, 'mealTypes', 1)).toEqual({ kind: 'missing' });
    expect(cellAt(rows, 'serviceAreas', 1)).toEqual({ kind: 'missing' });
    expect(cellAt(rows, 'eventTypes', 0)).toEqual({ kind: 'text', text: 'Wedding' });
  });

  it('says so when the engine cited no matching factor', () => {
    const rows = buildCompareRows([SPARSE_ITEM], null);
    expect(cellAt(rows, 'reasons', 0)).toEqual({
      kind: 'text',
      text: 'No factor scored above zero',
    });
  });

  it('keeps pricing and capacity honest when pricing is absent', () => {
    const rows = buildCompareRows([SPARSE_ITEM], null);
    expect(cellAt(rows, 'price', 0)).toEqual({ kind: 'text', text: 'Price on request' });
    expect(cellAt(rows, 'capacity', 0)).toEqual({ kind: 'text', text: 'Serves 50–500 guests' });
    expect(cellAt(rows, 'leadTime', 0)).toEqual({ kind: 'text', text: 'Lead time not listed' });
  });
});
