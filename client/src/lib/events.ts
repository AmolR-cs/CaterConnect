import { parseDateOnly } from '@caterconnect/shared';
import type {
  EventPayload,
  EventStatus,
  FilterFailureCounts,
  RecommendationSort,
  ScoreFactors,
} from '@caterconnect/shared';

import { api } from './api';

/** Event DTO — mirrors GET /api/events endpoints. */
export interface EventDto {
  id: number;
  eventType: string | null;
  eventDate: string | null;
  city: string | null;
  guestCount: number | null;
  cuisine: string | null;
  mealType: string | null;
  maxBudget: number | null;
  additionalNotes: string | null;
  status: EventStatus;
  isComplete: boolean;
  createdAt: string;
  updatedAt: string;
}

/** One ranked recommendation — `score` is relevance, never a rating. */
export interface RecommendationItem {
  catererId: number;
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
  estimatedMinCost?: number | null;
  estimatedMaxCost?: number | null;
  advanceNoticeDays: number | null;
  imagePath: string | null;
  score: number;
  factors: ScoreFactors;
  reasons: string[];
}

export interface RecommendationResult {
  event: EventDto;
  totalApproved: number;
  totalEligible: number;
  filtersFailed: FilterFailureCounts;
  results: RecommendationItem[];
}

export interface RecommendationOptions {
  sort?: RecommendationSort;
  minScore?: number;
}

export async function fetchEvents(signal?: AbortSignal): Promise<EventDto[]> {
  return api<EventDto[]>('/api/events', { signal });
}

export async function fetchEvent(id: number, signal?: AbortSignal): Promise<EventDto> {
  return api<EventDto>(`/api/events/${id}`, { signal });
}

export async function createEvent(payload: EventPayload): Promise<EventDto> {
  return api<EventDto>('/api/events', { method: 'POST', body: payload });
}

export async function updateEvent(id: number, payload: EventPayload): Promise<EventDto> {
  return api<EventDto>(`/api/events/${id}`, { method: 'PUT', body: payload });
}

export async function deleteEvent(id: number): Promise<{ id: number }> {
  return api<{ id: number }>(`/api/events/${id}`, { method: 'DELETE' });
}

export async function fetchRecommendations(
  id: number,
  options: RecommendationOptions = {},
  signal?: AbortSignal
): Promise<RecommendationResult> {
  const params = new URLSearchParams();
  if (options.sort && options.sort !== 'score') params.set('sort', options.sort);
  if (options.minScore !== undefined) params.set('minScore', String(options.minScore));
  const query = params.toString();
  return api<RecommendationResult>(
    `/api/events/${id}/recommendations${query ? `?${query}` : ''}`,
    { signal }
  );
}

export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  DRAFT: 'Draft',
  ACTIVE: 'Submitted',
  ARCHIVED: 'Archived',
};

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatEventDate(value: string | null): string {
  if (!value) return 'Date not set';
  const date = parseDateOnly(value);
  return date ? formatDate(date) : value;
}

export function formatTimestamp(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : formatDate(date);
}

export function formatRupees(value: number): string {
  return `₹${value.toLocaleString('en-IN')}`;
}

export function formatNumber(value: number): string {
  return value.toLocaleString('en-IN');
}
