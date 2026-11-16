import { describe, expect, it } from 'vitest';
import type { EventRequirements, ScoreFactors } from '@caterconnect/shared';

import { applyHardFilters } from '../../src/services/recommendation/filters.js';
import { explainCandidate } from '../../src/services/recommendation/explain.js';
import { recommend } from '../../src/services/recommendation/index.js';
import { compareScored, rankCandidates } from '../../src/services/recommendation/rank.js';
import type { ScoredCandidate } from '../../src/services/recommendation/rank.js';
import {
  budgetFitScore,
  capacityFitScore,
  cuisineVersatilityScore,
  eventTypeFocusScore,
  locationScore,
  mealTypeFocusScore,
  profileCompletenessScore,
  profileChecksPresent,
  scoreCandidate,
} from '../../src/services/recommendation/score.js';
import type { RecommendationCandidate } from '../../src/services/recommendation/types.js';

/** Fixed clock: 2026-06-01 (local). The event below is 30 days out. */
const NOW = new Date(2026, 5, 1, 10, 0, 0);

/** ppb = maxBudget / guestCount = ₹1,000. */
const REQUIREMENTS: EventRequirements = {
  eventType: 'Wedding',
  eventDate: '2026-07-01',
  city: 'Mumbai',
  guestCount: 100,
  cuisine: 'North Indian',
  mealType: 'Vegetarian',
  maxBudget: 100_000,
};

/** A candidate that passes every hard filter and scores 97/100 with the base requirements. */
function candidate(overrides: Partial<RecommendationCandidate> = {}): RecommendationCandidate {
  return {
    id: 1,
    businessName: 'Spice Route Kitchen',
    baseCity: 'Mumbai',
    capacityMin: 50,
    capacityMax: 200,
    priceMinPp: 600,
    priceMaxPp: 900,
    advanceNoticeDays: 7,
    tagline: 'Fresh, local, honest',
    intro: 'A demo caterer used only in tests.',
    imagePath: '/images/demo-caterer.jpg',
    hasPackages: true,
    serviceAreas: ['Mumbai', 'Pune'],
    cuisines: ['North Indian', 'Chinese', 'South Indian', 'Mughlai'],
    eventTypes: ['Wedding'],
    mealTypes: ['Vegetarian', 'Jain'],
    ...overrides,
  };
}

describe('hard eligibility filters (ARCHITECTURE §6.2)', () => {
  it('matches the event city against service areas case-insensitively', () => {
    const { eligible } = applyHardFilters(
      REQUIREMENTS,
      [candidate({ serviceAreas: ['MUMBAI', 'pune'] })],
      NOW
    );
    expect(eligible).toHaveLength(1);
  });

  it('excludes a candidate whose service areas do not cover the event city', () => {
    const { eligible, filtersFailed } = applyHardFilters(
      REQUIREMENTS,
      [candidate({ serviceAreas: ['Pune'] })],
      NOW
    );
    expect(eligible).toHaveLength(0);
    expect(filtersFailed.serviceArea).toBe(1);
  });

  it('keeps candidates eligible when event type is not preferred, but records preference failure if excluded by location/capacity', () => {
    const { eligible } = applyHardFilters(
      REQUIREMENTS,
      [candidate({ eventTypes: ['Corporate'] })],
      NOW
    );
    expect(eligible).toHaveLength(1);

    const excluded = applyHardFilters(
      REQUIREMENTS,
      [candidate({ serviceAreas: ['Delhi'], eventTypes: ['Corporate'] })],
      NOW
    );
    expect(excluded.eligible).toHaveLength(0);
    expect(excluded.filtersFailed.serviceArea).toBe(1);
    expect(excluded.filtersFailed.eventType).toBe(1);
  });

  it('treats capacity bounds as inclusive', () => {
    const atMin = applyHardFilters(REQUIREMENTS, [candidate({ capacityMin: 100 })], NOW);
    expect(atMin.eligible).toHaveLength(1);

    const atMax = applyHardFilters(REQUIREMENTS, [candidate({ capacityMax: 100 })], NOW);
    expect(atMax.eligible).toHaveLength(1);

    const belowMin = applyHardFilters(REQUIREMENTS, [candidate({ capacityMin: 101 })], NOW);
    expect(belowMin.filtersFailed.capacity).toBe(1);

    const aboveMax = applyHardFilters(REQUIREMENTS, [candidate({ capacityMax: 99 })], NOW);
    expect(aboveMax.filtersFailed.capacity).toBe(1);
  });

  it('keeps candidates eligible when cuisine is not preferred, but records failure if excluded by location/capacity', () => {
    const { eligible } = applyHardFilters(
      REQUIREMENTS,
      [candidate({ cuisines: ['Continental', 'Chinese'] })],
      NOW
    );
    expect(eligible).toHaveLength(1);

    const excluded = applyHardFilters(
      REQUIREMENTS,
      [candidate({ serviceAreas: ['Delhi'], cuisines: ['Continental', 'Chinese'] })],
      NOW
    );
    expect(excluded.eligible).toHaveLength(0);
    expect(excluded.filtersFailed.serviceArea).toBe(1);
    expect(excluded.filtersFailed.cuisine).toBe(1);
  });

  it('keeps candidates eligible when meal type is not preferred, but records failure if excluded by location/capacity', () => {
    const { eligible } = applyHardFilters(
      REQUIREMENTS,
      [candidate({ mealTypes: ['Breakfast'] })],
      NOW
    );
    expect(eligible).toHaveLength(1);

    const excluded = applyHardFilters(
      REQUIREMENTS,
      [candidate({ serviceAreas: ['Delhi'], mealTypes: ['Breakfast'] })],
      NOW
    );
    expect(excluded.eligible).toHaveLength(0);
    expect(excluded.filtersFailed.serviceArea).toBe(1);
    expect(excluded.filtersFailed.mealType).toBe(1);
  });

  it('excludes a candidate missing any attribute a filter needs', () => {
    const empty = applyHardFilters(
      REQUIREMENTS,
      [
        candidate({
          serviceAreas: [],
          eventTypes: [],
          cuisines: [],
          mealTypes: [],
        }),
      ],
      NOW
    );
    expect(empty.eligible).toHaveLength(0);
    expect(empty.filtersFailed.serviceArea).toBe(1);
    expect(empty.filtersFailed.eventType).toBe(1);
    expect(empty.filtersFailed.cuisine).toBe(1);
    expect(empty.filtersFailed.mealType).toBe(1);
  });

  it('enforces advance notice when set: day count must be at least the notice', () => {
    const daySix = { ...REQUIREMENTS, eventDate: '2026-06-07' };
    expect(applyHardFilters(daySix, [candidate({ advanceNoticeDays: 7 })], NOW).filtersFailed.notice).toBe(1);

    const daySeven = { ...REQUIREMENTS, eventDate: '2026-06-08' };
    expect(applyHardFilters(daySeven, [candidate({ advanceNoticeDays: 7 })], NOW).eligible).toHaveLength(1);
  });

  it('ignores advance notice when the caterer has not set it', () => {
    const tomorrow = { ...REQUIREMENTS, eventDate: '2026-06-02' };
    const { eligible } = applyHardFilters(tomorrow, [candidate({ advanceNoticeDays: null })], NOW);
    expect(eligible).toHaveLength(1);
  });

  it('counts every filter that excluded a candidate independently', () => {
    const { eligible, filtersFailed } = applyHardFilters(
      REQUIREMENTS,
      [candidate({ cuisines: ['Continental'], mealTypes: ['Breakfast'], capacityMax: 10 })],
      NOW
    );
    expect(eligible).toHaveLength(0);
    expect(filtersFailed.cuisine).toBe(1);
    expect(filtersFailed.mealType).toBe(1);
    expect(filtersFailed.capacity).toBe(1);
    expect(filtersFailed.serviceArea).toBe(0);
    expect(filtersFailed.eventType).toBe(0);
    expect(filtersFailed.notice).toBe(0);
  });
});

describe('budget fit (ppb = ₹1,000)', () => {
  it('awards full 30 when priceMin is within budget', () => {
    expect(budgetFitScore(1000, 600, 1000)).toBe(30);
    expect(budgetFitScore(1000, 600, 900)).toBe(30);
    expect(budgetFitScore(1000, 1000, 1200)).toBe(30);
    expect(budgetFitScore(50, 15000, 200, 500)).toBe(30);
  });

  it('awards partial 15 when priceMin exceeds budget up to 1.5x (expensive but possible)', () => {
    expect(budgetFitScore(1000, 1050, 1300)).toBe(15);
    expect(budgetFitScore(1000, 1200, 1400)).toBe(15);
    expect(budgetFitScore(50, 15000, 400, 500)).toBe(15);
  });

  it('applies negative score impact (-10) when priceMin exceeds budget by more than 1.5x', () => {
    expect(budgetFitScore(1000, 1600, 2000)).toBe(-10);
    expect(budgetFitScore(50, 15000, 600, 800)).toBe(-10);
  });

  it('scores 0 when pricing is missing (neutral)', () => {
    expect(budgetFitScore(1000, null, 900)).toBe(0);
    expect(budgetFitScore(1000, null, null)).toBe(0);
  });

  it('awards full 30 when only priceMin is known and is within budget', () => {
    expect(budgetFitScore(1000, 600, null)).toBe(30);
  });
});

describe('individual factors (ARCHITECTURE §6.3)', () => {
  it('location: HQ in the event city → 15, service-area-only → 9', () => {
    expect(locationScore(REQUIREMENTS, candidate({ baseCity: 'mumbai' }))).toBe(15);
    expect(locationScore(REQUIREMENTS, candidate({ baseCity: 'Pune' }))).toBe(9);
  });

  it('cuisine versatility: 5 base points + up to 10 for extra cuisines', () => {
    expect(cuisineVersatilityScore(0)).toBe(0);
    expect(cuisineVersatilityScore(1)).toBe(5);
    expect(cuisineVersatilityScore(2)).toBeCloseTo(8.3333, 3);
    expect(cuisineVersatilityScore(4)).toBe(15);
    expect(cuisineVersatilityScore(10)).toBe(15);
  });

  it('event-type focus bands: 1 → 10, 2–3 → 8, 4–6 → 6, ≥7 → 4', () => {
    expect(eventTypeFocusScore(0)).toBe(0);
    expect(eventTypeFocusScore(1)).toBe(10);
    expect(eventTypeFocusScore(3)).toBe(8);
    expect(eventTypeFocusScore(4)).toBe(6);
    expect(eventTypeFocusScore(6)).toBe(6);
    expect(eventTypeFocusScore(7)).toBe(4);
    expect(eventTypeFocusScore(12)).toBe(4);
  });

  it('capacity fit: comfortable zone [0.25, 0.90] → 10, edge → 6', () => {
    expect(capacityFitScore(50, 200)).toBe(10);
    expect(capacityFitScore(180, 200)).toBe(10);
    expect(capacityFitScore(48, 200)).toBe(6);
    expect(capacityFitScore(182, 200)).toBe(6);
    expect(capacityFitScore(100, 0)).toBe(0);
  });

  it('meal-type focus bands: 1 → 10, 2–3 → 7, ≥4 → 5', () => {
    expect(mealTypeFocusScore(0)).toBe(0);
    expect(mealTypeFocusScore(1)).toBe(10);
    expect(mealTypeFocusScore(3)).toBe(7);
    expect(mealTypeFocusScore(4)).toBe(5);
    expect(mealTypeFocusScore(8)).toBe(5);
  });

  it('profile completeness: fraction of 7 checks present × 10', () => {
    const empty = candidate({
      tagline: null,
      intro: null,
      imagePath: null,
      priceMinPp: null,
      priceMaxPp: null,
      hasPackages: false,
      serviceAreas: ['Mumbai'],
      advanceNoticeDays: null,
    });
    expect(profileChecksPresent(empty)).toBe(0);
    expect(profileCompletenessScore(empty)).toBe(0);

    expect(profileChecksPresent(candidate())).toBe(7);
    expect(profileCompletenessScore(candidate())).toBe(10);

    const five = candidate({ imagePath: null, hasPackages: false });
    expect(profileCompletenessScore(five)).toBeCloseTo(50 / 7);
  });

  it('scoreCandidate sums the seven factors and reports the breakdown', () => {
    const { total, factors } = scoreCandidate(REQUIREMENTS, candidate());
    expect(factors).toEqual({
      budgetFit: 30,
      location: 15,
      cuisineVersatility: 15,
      eventTypeFocus: 10,
      capacityFit: 10,
      mealTypeFocus: 7,
      profileCompleteness: 10,
    });
    expect(total).toBe(97);
  });

  it('missing pricing scores 0 and lowers completeness — never a boost', () => {
    const { total, factors } = scoreCandidate(
      REQUIREMENTS,
      candidate({ priceMinPp: null, priceMaxPp: null })
    );
    expect(factors.budgetFit).toBe(0);
    expect(factors.profileCompleteness).toBeCloseTo(60 / 7);
    expect(total).toBeLessThan(97);
  });
});

const FULL_FACTORS: ScoreFactors = {
  budgetFit: 30,
  location: 15,
  cuisineVersatility: 15,
  eventTypeFocus: 10,
  capacityFit: 10,
  mealTypeFocus: 10,
  profileCompleteness: 10,
};

function scored(overrides: {
  total: number;
  factors?: Partial<ScoreFactors>;
  candidate?: Partial<RecommendationCandidate>;
}): ScoredCandidate {
  return {
    candidate: candidate(overrides.candidate),
    total: overrides.total,
    factors: { ...FULL_FACTORS, ...overrides.factors },
  };
}

describe('ranking and determinism (ARCHITECTURE §6.5)', () => {
  it('orders by total descending', () => {
    const high = scored({ total: 80 });
    const low = scored({ total: 60 });
    expect(rankCandidates([low, high])[0]).toBe(high);
  });

  it('breaks equal totals by budget fit, then profile completeness', () => {
    const budgetBetter = scored({ total: 80, factors: { budgetFit: 30, profileCompleteness: 0 } });
    const completenessBetter = scored({ total: 80, factors: { budgetFit: 20, profileCompleteness: 10 } });
    expect(compareScored(budgetBetter, completenessBetter)).toBeLessThan(0);
    expect(compareScored(completenessBetter, budgetBetter)).toBeGreaterThan(0);
  });

  it('breaks remaining ties by business name in code-point order, then id', () => {
    const named = (businessName: string, id: number): ScoredCandidate =>
      scored({ total: 80, candidate: { businessName, id } });

    // Code-point order: 'B' (66) sorts before 'a' (97); locale-aware order would reverse this.
    expect(compareScored(named('Banana Caterers', 9), named('apple catering', 1))).toBeLessThan(0);

    const sameName = named('Twin Kitchens', 7);
    const sameNameHigherId = named('Twin Kitchens', 8);
    expect(compareScored(sameName, sameNameHigherId)).toBeLessThan(0);
  });

  it('does not mutate the input array', () => {
    const low = scored({ total: 60 });
    const high = scored({ total: 80 });
    const input = [low, high];
    rankCandidates(input);
    expect(input).toEqual([low, high]);
  });

  it('sorts by the unrounded total, not the displayed integer', () => {
    // A: 2 cuisines (8.33) with 5/7 profile checks (7.14) → 87.476
    // B: 1 cuisine (5) with a complete profile (10) → 87.0
    // Both display as 87, but A must rank first.
    const a = candidate({
      id: 1,
      businessName: 'Zeta Catering',
      cuisines: ['North Indian', 'Chinese'],
      imagePath: null,
      hasPackages: false,
    });
    const b = candidate({ id: 2, businessName: 'Alpha Catering', cuisines: ['North Indian'] });

    const { results } = recommend(REQUIREMENTS, [b, a], NOW);
    expect(results).toHaveLength(2);
    expect(Math.round(results[0].total)).toBe(Math.round(results[1].total));
    expect(results[0].candidate.businessName).toBe('Zeta Catering');
  });

  it('is deterministic: identical inputs produce identical output', () => {
    const pool = [
      candidate({ id: 1 }),
      candidate({ id: 2, businessName: 'Golden Leaf', cuisines: ['North Indian'], eventTypes: ['Wedding', 'Birthday'] }),
      candidate({ id: 3, businessName: 'Coastal Breeze', serviceAreas: ['Pune'] }),
    ];
    const first = recommend(REQUIREMENTS, pool, NOW);
    const second = recommend(REQUIREMENTS, pool, NOW);
    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
  });
});

describe('explanations (ARCHITECTURE §6.6)', () => {
  it('cites the top three factors by weight from actual data', () => {
    const { factors } = scoreCandidate(REQUIREMENTS, candidate());
    const reasons = explainCandidate(REQUIREMENTS, candidate(), factors);
    expect(reasons).toEqual([
      'Within your ₹1,000 per-person budget',
      'Based in Mumbai',
      'Offers North Indian and 3 more cuisines',
    ]);
  });

  it('never cites a zero-scoring factor as a positive', () => {
    const withoutPricing = candidate({ priceMinPp: null, priceMaxPp: null });
    const { factors } = scoreCandidate(REQUIREMENTS, withoutPricing);
    const reasons = explainCandidate(REQUIREMENTS, withoutPricing, factors);
    expect(factors.budgetFit).toBe(0);
    expect(reasons).toHaveLength(3);
    expect(reasons.join(' ')).not.toContain('₹');
    expect(reasons).toContain('Based in Mumbai');
  });

  it('phrases lower-weight factors when heavier ones scored zero', () => {
    const reasons = explainCandidate(REQUIREMENTS, candidate(), {
      budgetFit: 0,
      location: 15,
      cuisineVersatility: 0,
      eventTypeFocus: 10,
      capacityFit: 10,
      mealTypeFocus: 7,
      profileCompleteness: 10,
    });
    expect(reasons).toEqual([
      'Based in Mumbai',
      'Specializes in Wedding catering',
      'Comfortably serves 100 guests',
    ]);
  });

  it('reports partial profile completeness honestly', () => {
    const partial = candidate({ hasPackages: false });
    const reasons = explainCandidate(REQUIREMENTS, partial, {
      budgetFit: 0,
      location: 0,
      cuisineVersatility: 0,
      eventTypeFocus: 0,
      capacityFit: 0,
      mealTypeFocus: 0,
      profileCompleteness: 60 / 7,
    });
    expect(reasons).toEqual(['Profile 86% complete']);
  });
});

describe('pipeline guarantees (ARCHITECTURE §6.1, §6.4)', () => {
  it('returns an empty result list with a per-filter breakdown when nobody qualifies on essential criteria', () => {
    const outcome = recommend(
      REQUIREMENTS,
      [
        candidate({ id: 1, serviceAreas: ['Delhi'], cuisines: ['Continental'] }),
        candidate({ id: 2, serviceAreas: ['Delhi'] }),
        candidate({ id: 3, capacityMax: 20, eventTypes: ['Corporate'], mealTypes: ['Breakfast'] }),
      ],
      NOW
    );

    expect(outcome.results).toEqual([]);
    expect(outcome.totalApproved).toBe(3);
    expect(outcome.totalEligible).toBe(0);
    expect(outcome.filtersFailed).toEqual({
      serviceArea: 2,
      eventType: 1,
      capacity: 1,
      cuisine: 1,
      mealType: 1,
      notice: 0,
    });
  });

  it('includes preference alternatives as eligible candidates with adjusted rank and explanations', () => {
    const outcome = recommend(
      REQUIREMENTS,
      [candidate({ id: 1 }), candidate({ id: 2, cuisines: ['Continental'] })],
      NOW
    );

    expect(outcome.totalApproved).toBe(2);
    expect(outcome.totalEligible).toBe(2);
    expect(outcome.results).toHaveLength(2);
    expect(outcome.results[0].candidate.id).toBe(1); // preferred cuisine scores 97
    expect(outcome.results[1].candidate.id).toBe(2); // non-preferred cuisine scores 82
    expect(outcome.results[0].reasons.length).toBeGreaterThan(0);
    expect(outcome.results[1].reasons.length).toBeGreaterThan(0);
  });

  it('diagnostic caterer (Section 15): 40-400 capacity, ₹200-₹500 price matches 50 guests at ₹300/plate', () => {
    const diagnosticCaterer = candidate({
      id: 99,
      businessName: 'Diagnostic Spreads',
      baseCity: 'Nagpur',
      serviceAreas: ['Nagpur', 'Nashik', 'Mumbai'],
      capacityMin: 40,
      capacityMax: 400,
      priceMinPp: 200,
      priceMaxPp: 500,
      cuisines: ['North Indian', 'South Indian'],
      eventTypes: ['Wedding', 'Birthday Party'],
      mealTypes: ['Vegetarian'],
    });

    const event50Guests: EventRequirements = {
      eventType: 'Wedding',
      eventDate: '2026-07-01',
      city: 'Mumbai',
      guestCount: 50,
      cuisine: 'North Indian',
      mealType: 'Vegetarian',
      maxBudget: 15_000, // 15000 / 50 = ₹300 per plate
    };

    const outcome = recommend(event50Guests, [diagnosticCaterer], NOW);
    expect(outcome.totalEligible).toBe(1);
    expect(outcome.results[0].candidate.id).toBe(99);
    expect(outcome.results[0].total).toBeGreaterThanOrEqual(70);
    // 50 guests is within 40-400, ₹300 is within ₹200-₹500
    expect(outcome.results[0].reasons).toContain('Price range spans your ₹300 per-person budget');
  });

  it('handles an empty candidate pool', () => {
    const outcome = recommend(REQUIREMENTS, [], NOW);
    expect(outcome.results).toEqual([]);
    expect(outcome.totalApproved).toBe(0);
    expect(outcome.totalEligible).toBe(0);
    expect(Object.values(outcome.filtersFailed).every((count) => count === 0)).toBe(true);
  });
});
