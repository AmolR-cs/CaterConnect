import { daysUntilEvent } from '@caterconnect/shared';
import type { FilterFailureCounts } from '@caterconnect/shared';

import type { EventDto } from '../../lib/events';

interface FilterLine {
  key: string;
  text: string;
}

/**
 * Turns the engine's per-filter exclusion counts into plain-language lines.
 * A caterer excluded by several requirements is counted once per requirement,
 * so these lines describe reasons, not distinct caterers.
 */
function describeFilterFailures(
  event: EventDto,
  filtersFailed: FilterFailureCounts
): FilterLine[] {
  const lines: FilterLine[] = [];
  const days = event.eventDate !== null ? daysUntilEvent(event.eventDate, new Date()) : null;

  if (filtersFailed.serviceArea > 0 && event.city) {
    const count = filtersFailed.serviceArea;
    lines.push({
      key: 'serviceArea',
      text: `${count} caterer${count === 1 ? " doesn't" : "s don't"} serve events in ${event.city}`,
    });
  }
  if (filtersFailed.eventType > 0 && event.eventType) {
    const count = filtersFailed.eventType;
    lines.push({
      key: 'eventType',
      text: `${count} caterer${count === 1 ? " doesn't" : "s don't"} take on ${event.eventType} events`,
    });
  }
  if (filtersFailed.capacity > 0 && event.guestCount !== null) {
    const count = filtersFailed.capacity;
    lines.push({
      key: 'capacity',
      text: `${count} caterer${count === 1 ? ' cannot' : 's cannot'} host ${event.guestCount} guests`,
    });
  }
  if (filtersFailed.cuisine > 0 && event.cuisine) {
    const count = filtersFailed.cuisine;
    lines.push({
      key: 'cuisine',
      text: `${count} caterer${count === 1 ? ' does not' : 's do not'} offer ${event.cuisine} catering`,
    });
  }
  if (filtersFailed.mealType > 0 && event.mealType) {
    const count = filtersFailed.mealType;
    lines.push({
      key: 'mealType',
      text: `${count} caterer${count === 1 ? ' does not' : 's do not'} provide ${event.mealType} menus`,
    });
  }
  if (filtersFailed.notice > 0) {
    const count = filtersFailed.notice;
    const tail =
      days !== null && days >= 0
        ? `more than ${days} day${days === 1 ? '' : 's'}' notice for your date`
        : 'more notice than you have for your date';
    lines.push({
      key: 'notice',
      text: `${count} caterer${count === 1 ? ' needs' : 's need'} ${tail}`,
    });
  }

  return lines;
}

interface ExclusionsBreakdownProps {
  event: EventDto;
  filtersFailed: FilterFailureCounts;
  excludedCount: number;
}

export function ExclusionsBreakdown({ event, filtersFailed, excludedCount }: ExclusionsBreakdownProps) {
  const lines = describeFilterFailures(event, filtersFailed);
  if (lines.length === 0 || excludedCount <= 0) return null;

  return (
    <details className="rounded-[var(--radius-md)] border border-line bg-[var(--color-surface-raised)] p-4 text-sm">
      <summary className="cursor-pointer font-medium text-ink">
        Why {excludedCount} other caterer{excludedCount === 1 ? ' was' : 's were'} excluded
      </summary>
      <ul className="mt-3 flex list-disc flex-col gap-1 pl-5 text-ink-muted">
        {lines.map((line) => (
          <li key={line.key}>{line.text}</li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-ink-muted">
        A caterer is counted once per requirement they cannot meet, so a caterer missing several
        requirements appears in several lines above.
      </p>
    </details>
  );
}
