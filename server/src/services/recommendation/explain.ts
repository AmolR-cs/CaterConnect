import { BUDGET_FIT_TOLERANCE, EXPLAINED_FACTOR_LIMIT, SCORE_FACTOR_ORDER, SCORE_WEIGHTS } from '@caterconnect/shared';
import type { EventRequirements, ScoreFactorKey, ScoreFactors } from '@caterconnect/shared';

import { includesCaseInsensitive } from './filters.js';
import { profileChecksPresent } from './score.js';
import type { RecommendationCandidate } from './types.js';

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

function phraseBudgetFit(
  requirements: EventRequirements,
  candidate: RecommendationCandidate,
  pricePerPlateBudget: number
): string {
  const { priceMinPp, priceMaxPp } = candidate;

  if (priceMinPp === null || priceMaxPp === null) {
    if (priceMinPp !== null) {
      if (priceMinPp <= pricePerPlateBudget) {
        return `Starting price within your ₹${inr.format(pricePerPlateBudget)} per-person budget`;
      }
      return `Starting price above your ₹${inr.format(pricePerPlateBudget)} per-person budget`;
    }
    return 'Pricing needs confirmation';
  }

  const budget = `₹${inr.format(pricePerPlateBudget)} per-person budget`;
  if (priceMaxPp <= pricePerPlateBudget) {
    return `Within your ${budget}`;
  }
  if (priceMinPp <= pricePerPlateBudget) {
    return `Price range spans your ${budget}`;
  }
  if (priceMinPp <= BUDGET_FIT_TOLERANCE * pricePerPlateBudget) {
    return `Close to your ${budget}`;
  }
  return `Priced above your ${budget}`;
}

function phraseLocation(requirements: EventRequirements, candidate: RecommendationCandidate): string {
  return candidate.baseCity.toLowerCase() === requirements.city.toLowerCase()
    ? `Based in ${candidate.baseCity}`
    : `Serves ${requirements.city} events`;
}

function phraseCuisineVersatility(requirements: EventRequirements, candidate: RecommendationCandidate): string {
  const matches = includesCaseInsensitive(candidate.cuisines, requirements.cuisine);
  if (!matches) {
    return 'Cuisine preference not confirmed';
  }
  const extra = candidate.cuisines.length - 1;
  if (extra <= 0) return `Offers ${requirements.cuisine} menus`;
  return `Offers ${requirements.cuisine} and ${extra} more cuisine${extra === 1 ? '' : 's'}`;
}

function phraseEventTypeFocus(requirements: EventRequirements, candidate: RecommendationCandidate): string {
  const count = candidate.eventTypes.length;
  if (count === 1) return `Specializes in ${requirements.eventType} catering`;
  if (count <= 3) return `Experienced with ${requirements.eventType} events`;
  if (count <= 6) return `Handles ${requirements.eventType} among ${count} event types`;
  return `Broad event experience (${count} event types)`;
}

function phraseCapacityFit(requirements: EventRequirements, candidate: RecommendationCandidate): string {
  const ratio = candidate.capacityMax > 0 ? requirements.guestCount / candidate.capacityMax : 0;
  return ratio >= 0.25 && ratio <= 0.9
    ? `Comfortably serves ${requirements.guestCount} guests`
    : `Can serve ${requirements.guestCount} guests`;
}

function phraseMealTypeFocus(requirements: EventRequirements, candidate: RecommendationCandidate): string {
  const count = candidate.mealTypes.length;
  if (count === 1) return `Specializes in ${requirements.mealType} menus`;
  if (count <= 3) return `Offers ${requirements.mealType} menus`;
  return `${requirements.mealType} available among ${count} meal styles`;
}

function phraseProfileCompleteness(candidate: RecommendationCandidate): string {
  const present = profileChecksPresent(candidate);
  if (present === 7) return 'Complete business profile';
  return `Profile ${Math.round((present / 7) * 100)}% complete`;
}

function phraseFactor(
  key: ScoreFactorKey,
  requirements: EventRequirements,
  candidate: RecommendationCandidate,
  pricePerPlateBudget: number
): string {
  switch (key) {
    case 'budgetFit':
      return phraseBudgetFit(requirements, candidate, pricePerPlateBudget);
    case 'location':
      return phraseLocation(requirements, candidate);
    case 'cuisineVersatility':
      return phraseCuisineVersatility(requirements, candidate);
    case 'eventTypeFocus':
      return phraseEventTypeFocus(requirements, candidate);
    case 'capacityFit':
      return phraseCapacityFit(requirements, candidate);
    case 'mealTypeFocus':
      return phraseMealTypeFocus(requirements, candidate);
    case 'profileCompleteness':
      return phraseProfileCompleteness(candidate);
  }
}

/**
 * Up to three reasons, taken from the highest-weight factors that scored above 0
 * (equal weights keep factor declaration order). Zero-scoring factors are never cited,
 * and every phrase is derived from the candidate's actual data.
 */
export function explainCandidate(
  requirements: EventRequirements,
  candidate: RecommendationCandidate,
  factors: ScoreFactors
): string[] {
  const pricePerPlateBudget = requirements.maxBudget / requirements.guestCount;

  const reasons = SCORE_FACTOR_ORDER.map((key, index) => ({ key, index }))
    .filter(({ key }) => (key === 'budgetFit' ? factors[key] !== 0 : factors[key] > 0))
    .sort((a, b) => SCORE_WEIGHTS[b.key] - SCORE_WEIGHTS[a.key] || a.index - b.index)
    .slice(0, EXPLAINED_FACTOR_LIMIT)
    .map(({ key }) => phraseFactor(key, requirements, candidate, pricePerPlateBudget));

  if (reasons.length < EXPLAINED_FACTOR_LIMIT) {
    if (
      (candidate.priceMinPp === null || candidate.priceMaxPp === null) &&
      !reasons.includes('Pricing needs confirmation') &&
      !reasons.includes('No pricing published — contact for a quote')
    ) {
      reasons.push(candidate.priceMinPp === null ? 'No pricing published — contact for a quote' : 'Pricing needs confirmation');
    }
  }

  if (reasons.length < EXPLAINED_FACTOR_LIMIT) {
    if (
      !includesCaseInsensitive(candidate.cuisines, requirements.cuisine) &&
      !reasons.includes('Cuisine preference not confirmed')
    ) {
      reasons.push('Cuisine preference not confirmed');
    }
  }

  return reasons;
}
