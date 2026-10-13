import { AlertCircle, Clock } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { buttonClasses } from '../../components/ui/buttonStyles';

export function StatusCard({
  icon,
  title,
  explanation,
  children,
}: {
  icon: ReactNode;
  title: string;
  explanation: string;
  children?: ReactNode;
}) {
  return (
    <div className="rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] px-6 py-16 text-center shadow-card">
      <span
        className="mx-auto flex h-12 w-12 items-center justify-center rounded-full"
        style={{ backgroundColor: 'rgba(214,173,101,0.1)', color: 'var(--color-primary)' }}
      >
        {icon}
      </span>
      <h2 className="mt-4 font-display text-xl font-semibold text-ink">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">{explanation}</p>
      {children && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">{children}</div>
      )}
    </div>
  );
}

export function ResultsLoading() {
  return (
    <div className="container-app py-10 sm:py-12">
      <div role="status" aria-label="Loading recommendations">
        <p className="sr-only">Loading recommendations…</p>
        <div aria-hidden>
          <div className="h-3 w-32 rounded bg-[var(--color-surface-hover)]" />
          <div className="mt-3 h-8 w-64 rounded bg-[var(--color-surface-hover)]" />
        </div>
        <div className="mt-8 grid gap-6 lg:grid-cols-2" aria-hidden>
          {[0, 1].map((index) => (
            <div
              key={index}
              className="animate-pulse rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] p-5"
            >
              <div className="h-40 rounded-[var(--radius-md)] bg-[var(--color-surface-hover)]" />
              <div className="mt-4 h-5 w-3/4 rounded bg-[var(--color-surface-hover)]" />
              <div className="mt-2 h-4 w-1/2 rounded bg-[var(--color-surface-hover)]" />
              <div className="mt-4 h-4 w-2/3 rounded bg-[var(--color-surface-hover)]" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export type ResultsErrorKind = 'missing' | 'conflict' | 'failed';

/**
 * Failure states with a way forward: a draft event links back to the wizard, a transport
 * failure offers a retry, and a deleted event says so plainly.
 */
export function ResultsError({
  kind,
  message,
  eventId,
  onRetry,
}: {
  kind: ResultsErrorKind;
  message: string;
  eventId: number | null;
  onRetry: () => void;
}) {
  return (
    <div className="container-app py-16">
      {kind === 'conflict' ? (
        <StatusCard
          icon={<Clock size={24} strokeWidth={1.75} aria-hidden />}
          title="Recommendations are not available yet"
          explanation={message}
        >
          {eventId !== null && (
            <Link to={`/events/${eventId}/edit`} className={buttonClasses('primary', 'md')}>
              Review and submit the event
            </Link>
          )}
          <Link to="/events" className={buttonClasses('secondary', 'md')}>
            Back to My Events
          </Link>
        </StatusCard>
      ) : (
        <StatusCard
          icon={<AlertCircle size={24} strokeWidth={1.75} aria-hidden />}
          title={kind === 'missing' ? 'Event not found' : "We couldn't load your matches"}
          explanation={message}
        >
          {kind === 'failed' && (
            <button type="button" className={buttonClasses('primary', 'md')} onClick={onRetry}>
              Try again
            </button>
          )}
          <Link to="/events" className={buttonClasses('secondary', 'md')}>
            Back to My Events
          </Link>
        </StatusCard>
      )}
    </div>
  );
}
