import { Link } from 'react-router-dom';

import { buttonClasses } from '../../components/ui/buttonStyles';
import { formatEventDate, formatNumber, formatRupees } from '../../lib/events';
import type { EventDto } from '../../lib/events';

interface SummaryRow {
  label: string;
  value: string;
}

function buildRows(event: EventDto): SummaryRow[] {
  const rows: SummaryRow[] = [];
  if (event.eventType) {
    rows.push({ label: 'Occasion', value: `${event.eventType} · ${formatEventDate(event.eventDate)}` });
  }
  if (event.city) rows.push({ label: 'City', value: event.city });
  if (event.guestCount !== null) {
    rows.push({ label: 'Guests', value: `${formatNumber(event.guestCount)} guests` });
  }
  if (event.cuisine) {
    rows.push({
      label: 'Food',
      value: event.mealType ? `${event.cuisine} · ${event.mealType}` : event.cuisine,
    });
  }
  if (event.maxBudget !== null) {
    let value = `${formatRupees(event.maxBudget)} total`;
    if (event.guestCount !== null && event.guestCount > 0) {
      value += ` · about ${formatRupees(Math.round(event.maxBudget / event.guestCount))} per plate`;
    }
    rows.push({ label: 'Budget', value });
  }
  return rows;
}

export function RequirementsSummary({ event }: { event: EventDto }) {
  const rows = buildRows(event);

  return (
    <section
      aria-label="Your requirements"
      className="rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] p-5 shadow-card sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-semibold text-ink">Your requirements</h2>
        <Link to={`/events/${event.id}/edit`} className={buttonClasses('secondary', 'md')}>
          Revise requirements
        </Link>
      </div>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((row) => (
          <div key={row.label}>
            <dt className="text-xs font-medium uppercase tracking-wide text-ink-muted">{row.label}</dt>
            <dd className="mt-0.5 text-sm text-ink">{row.value}</dd>
          </div>
        ))}
      </dl>
      {event.additionalNotes && (
        <div className="mt-4 border-t border-line pt-4">
          <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">Notes</p>
          <p className="mt-0.5 text-sm text-ink">{event.additionalNotes}</p>
        </div>
      )}
    </section>
  );
}
