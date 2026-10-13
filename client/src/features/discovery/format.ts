import type { CatererSummary } from './api';

/** Shown when a caterer has not published an attribute — never guessed, never left blank. */
export const NOT_LISTED = 'Not listed';

/**
 * Strips unwanted '(Demo)' suffixes from displayed business names and user names
 * in the presentation layer without altering database records or seed fixtures.
 */
export function stripDemo(name: string | null | undefined): string {
  if (!name) return '';
  return name.replace(/\s*\(\s*demo\s*\)/gi, '').trim();
}

export function formatPriceRange(min: number | null, max: number | null): string {
  if (min != null && max != null) return `₹${min}–₹${max} per plate`;
  if (min != null) return `From ₹${min} per plate`;
  if (max != null) return `Up to ₹${max} per plate`;
  return 'Price on request';
}

export function formatCapacity({
  capacityMin,
  capacityMax,
}: Pick<CatererSummary, 'capacityMin' | 'capacityMax'>): string {
  return `Serves ${capacityMin}–${capacityMax} guests`;
}

function pluralDays(days: number): string {
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}

/**
 * Booking lead time derived from the caterer's listed `advance_notice_days`. It states a
 * requirement the caterer published — never a guarantee of availability (DESIGN_SYSTEM.md §10).
 */
export function formatLeadTime(days: number | null): string {
  if (days == null) return 'Lead time not listed';
  return days === 1 ? "1 day's notice" : `${pluralDays(days)}' notice`;
}

/** Lead time alongside how far away the event is; both figures come from stored data. */
export function formatLeadTimeForEvent(days: number | null, daysUntil: number | null): string {
  const leadTime = formatLeadTime(days);
  if (daysUntil == null) return leadTime;
  return `${leadTime} · ${pluralDays(daysUntil)} until your event`;
}
