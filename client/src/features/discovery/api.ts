import { api } from '../../lib/api';

/** Public caterer DTOs — mirror the API contract from GET /api/caterers endpoints. */
export interface CatererSummary {
  id: number;
  businessName: string;
  tagline: string | null;
  baseCity: string;
  serviceAreas: string[];
  cuisines: string[];
  eventTypes: string[];
  mealTypes: string[];
  capacityMin: number | null;
  capacityMax: number | null;
  priceMinPp: number | null;
  priceMaxPp: number | null;
  advanceNoticeDays: number | null;
  imagePath: string | null;
}

export interface CatererPackage {
  name: string;
  pricePerPlate?: number;
  highlights?: string[];
}

export interface CatererDetail extends CatererSummary {
  intro: string | null;
  packages: CatererPackage[];
}

export interface CatererListResult {
  items: CatererSummary[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

export interface CatererFilters {
  q?: string;
  city?: string;
  cuisine?: string;
  eventType?: string;
  page?: number;
  pageSize?: number;
}

export async function fetchCaterers(
  filters: CatererFilters,
  signal?: AbortSignal
): Promise<CatererListResult> {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.city) params.set('city', filters.city);
  if (filters.cuisine) params.set('cuisine', filters.cuisine);
  if (filters.eventType) params.set('eventType', filters.eventType);
  if (filters.page && filters.page > 1) params.set('page', String(filters.page));
  if (filters.pageSize) params.set('pageSize', String(filters.pageSize));

  const query = params.toString();
  return api<CatererListResult>(`/api/caterers${query ? `?${query}` : ''}`, { signal });
}

export async function fetchCaterer(id: number, signal?: AbortSignal): Promise<CatererDetail> {
  return api<CatererDetail>(`/api/caterers/${id}`, { signal });
}
