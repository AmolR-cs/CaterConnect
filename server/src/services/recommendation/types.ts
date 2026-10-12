/**
 * A caterer as the engine sees them: profile row plus junction attributes.
 * Built by the caller (eventService) from repositories; the engine itself does no I/O.
 */
export interface RecommendationCandidate {
  id: number;
  businessName: string;
  baseCity: string;
  capacityMin: number;
  capacityMax: number;
  priceMinPp: number | null;
  priceMaxPp: number | null;
  advanceNoticeDays: number | null;
  tagline: string | null;
  intro: string | null;
  imagePath: string | null;
  hasPackages: boolean;
  serviceAreas: string[];
  cuisines: string[];
  eventTypes: string[];
  mealTypes: string[];
}
