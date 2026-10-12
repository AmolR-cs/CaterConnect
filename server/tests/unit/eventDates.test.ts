import { describe, expect, it } from 'vitest';
import {
  daysUntilEvent,
  eventDateWindowError,
  parseDateOnly,
  startOfDay,
} from '@caterconnect/shared';

/** Fixed clock: 1 June 2026, 10:00 local. */
const NOW = new Date(2026, 5, 1, 10, 0, 0);

function dateOnly(daysFromNow: number): string {
  const date = new Date(2026, 5, 1 + daysFromNow);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

describe('parseDateOnly', () => {
  it('parses a valid calendar date to local midnight', () => {
    const parsed = parseDateOnly('2026-07-01');
    expect(parsed).not.toBeNull();
    expect(parsed?.getFullYear()).toBe(2026);
    expect(parsed?.getMonth()).toBe(6);
    expect(parsed?.getDate()).toBe(1);
  });

  it('rejects malformed strings and impossible dates', () => {
    expect(parseDateOnly('not-a-date')).toBeNull();
    expect(parseDateOnly('2026-7-1')).toBeNull();
    expect(parseDateOnly('2026-02-30')).toBeNull();
    expect(parseDateOnly('2025-02-29')).toBeNull();
    expect(parseDateOnly('2026-13-01')).toBeNull();
  });

  it('accepts a leap day in a leap year', () => {
    expect(parseDateOnly('2028-02-29')).not.toBeNull();
  });
});

describe('startOfDay', () => {
  it('drops the time component', () => {
    expect(startOfDay(NOW).getHours()).toBe(0);
    expect(startOfDay(NOW).getMinutes()).toBe(0);
  });
});

describe('daysUntilEvent', () => {
  it('counts whole days from today to the event date', () => {
    expect(daysUntilEvent(dateOnly(0), NOW)).toBe(0);
    expect(daysUntilEvent(dateOnly(1), NOW)).toBe(1);
    expect(daysUntilEvent(dateOnly(30), NOW)).toBe(30);
    expect(daysUntilEvent(dateOnly(-1), NOW)).toBe(-1);
  });

  it('is stable across an artificial DST phase in the clock time', () => {
    // Event 100 days out, clock time 23:59 — the day count must not shift.
    const lateNight = new Date(2026, 5, 1, 23, 59, 0);
    expect(daysUntilEvent(dateOnly(100), lateNight)).toBe(100);
  });

  it('returns null for unparseable dates', () => {
    expect(daysUntilEvent('nonsense', NOW)).toBeNull();
    expect(daysUntilEvent('2026-02-30', NOW)).toBeNull();
  });
});

describe('eventDateWindowError', () => {
  it('accepts today and rejects past dates', () => {
    expect(eventDateWindowError(dateOnly(0), NOW)).toBeNull();
    expect(eventDateWindowError(dateOnly(-1), NOW)).toBe('Choose a date from today onwards');
  });

  it('accepts the far edge (730 days) and rejects beyond it', () => {
    expect(eventDateWindowError(dateOnly(730), NOW)).toBeNull();
    expect(eventDateWindowError(dateOnly(731), NOW)).toBe(
      'Choose a date within the next 730 days'
    );
  });

  it('reports unparseable dates as invalid', () => {
    expect(eventDateWindowError('2026-02-30', NOW)).toBe('Enter a valid calendar date');
  });
});
