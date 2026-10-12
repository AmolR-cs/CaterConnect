import type {
  CatererProfileInput,
  CatererQuery,
  ModerationStatus,
} from '@caterconnect/shared';

import { api } from './api';

export interface PackageSummary {
  name: string;
  pricePerPlate?: number;
  highlights?: string[];
}

export interface OwnCatererProfile {
  id: number;
  businessName: string;
  tagline: string | null;
  intro: string | null;
  baseCity: string;
  serviceAreas: string[];
  cuisines: string[];
  eventTypes: string[];
  mealTypes: string[];
  capacityMin: number;
  capacityMax: number;
  priceMinPp: number | null;
  priceMaxPp: number | null;
  advanceNoticeDays: number | null;
  imagePath: string | null;
  packages: PackageSummary[];
  moderationStatus: ModerationStatus;
  profileCompletion: number;
}

export interface PublicCaterer {
  id: number;
  businessName: string;
  tagline: string | null;
  baseCity: string;
  serviceAreas: string[];
  cuisines: string[];
  eventTypes: string[];
  mealTypes: string[];
  capacityMin: number;
  capacityMax: number;
  priceMinPp: number | null;
  priceMaxPp: number | null;
  advanceNoticeDays: number | null;
  imagePath: string | null;
}

export interface CatererListResult {
  items: PublicCaterer[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

export function fetchOwnCatererProfile(signal?: AbortSignal): Promise<OwnCatererProfile> {
  return api<OwnCatererProfile>('/api/caterers/profile', { signal });
}

export function updateOwnCatererProfile(
  payload: CatererProfileInput
): Promise<OwnCatererProfile> {
  return api<OwnCatererProfile>('/api/caterers/profile', {
    method: 'PUT',
    body: payload,
  });
}

export function fetchPublicCaterers(
  query?: CatererQuery,
  signal?: AbortSignal
): Promise<CatererListResult> {
  const params = new URLSearchParams();
  if (query?.city) params.set('city', query.city);
  if (query?.cuisine) params.set('cuisine', query.cuisine);
  if (query?.eventType) params.set('eventType', query.eventType);
  if (query?.q) params.set('q', query.q);
  if (query?.page) params.set('page', String(query.page));
  if (query?.pageSize) params.set('pageSize', String(query.pageSize));

  const qs = params.toString() ? `?${params.toString()}` : '';
  return api<CatererListResult>(`/api/caterers${qs}`, { signal });
}
