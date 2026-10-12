import { EVENT_CONSTRAINTS } from './schemas.js';

/** Parses a YYYY-MM-DD string into a local-midnight Date; null for malformed or impossible dates. */
export function parseDateOnly(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  return date;
}

export function startOfDay(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/** Whole days from today (local midnight) to the event date; null when the date is unparseable. */
export function daysUntilEvent(eventDate: string, now: Date): number | null {
  const target = parseDateOnly(eventDate);
  if (!target) return null;
  const diffMs = target.getTime() - startOfDay(now).getTime();
  return Math.round(diffMs / 86_400_000);
}

/**
 * Human-readable error when the event date falls outside [today, today + maxDaysAhead];
 * null when valid. Date math uses an injectable `now` so it stays deterministic in tests.
 */
export function eventDateWindowError(value: string, now: Date): string | null {
  const days = daysUntilEvent(value, now);
  if (days === null) return 'Enter a valid calendar date';
  if (days < 0) return 'Choose a date from today onwards';
  if (days > EVENT_CONSTRAINTS.maxDaysAhead) {
    return `Choose a date within the next ${EVENT_CONSTRAINTS.maxDaysAhead} days`;
  }
  return null;
}
