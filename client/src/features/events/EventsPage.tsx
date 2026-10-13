import { AlertCircle, CalendarPlus, PlusCircle, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import type { EventStatus } from '@caterconnect/shared';

import { Badge } from '../../components/ui/Badge';
import { buttonClasses } from '../../components/ui/buttonStyles';
import { ApiError } from '../../lib/api';
import {
  deleteEvent,
  fetchEvents,
  formatEventDate,
  formatNumber,
  formatRupees,
  formatTimestamp,
} from '../../lib/events';
import type { EventDto } from '../../lib/events';

type Outcome = { status: 'loading' } | { status: 'error' } | { status: 'ready'; events: EventDto[] };

const STATUS_META: Record<EventStatus, { label: string; tone: 'neutral' | 'primary' | 'accent' }> = {
  DRAFT: { label: 'Draft', tone: 'accent' },
  ACTIVE: { label: 'Submitted', tone: 'primary' },
  ARCHIVED: { label: 'Archived', tone: 'neutral' },
};

export function EventsPage() {
  const [outcome, setOutcome] = useState<Outcome>({ status: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setOutcome({ status: 'loading' });
    fetchEvents(controller.signal)
      .then((events) => {
        if (!controller.signal.aborted) setOutcome({ status: 'ready', events });
      })
      .catch(() => {
        if (!controller.signal.aborted) setOutcome({ status: 'error' });
      });
    return () => controller.abort();
  }, [reloadKey]);

  const handleDelete = useCallback(async (id: number) => {
    setDeletingId(id);
    setActionError(null);
    try {
      await deleteEvent(id);
      setOutcome((current) =>
        current.status === 'ready'
          ? { status: 'ready', events: current.events.filter((event) => event.id !== id) }
          : current
      );
      setConfirmId(null);
    } catch (error) {
      setActionError(
        error instanceof ApiError
          ? error.message
          : 'Unable to delete this event right now. Please try again.'
      );
    } finally {
      setDeletingId(null);
    }
  }, []);

  return (
    <div style={{ backgroundColor: 'var(--color-bg)' }}>
      <div className="container-app py-10 sm:py-12">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="eyebrow">Your events</p>
            <h1 className="heading-display mt-2 text-3xl sm:text-4xl">My Events</h1>
            <p className="mt-3 text-ink-muted">
              Create an event, submit it, and see which approved caterers fit your date, city, guest
              count, and budget.
            </p>
          </div>
          <Link to="/events/new" className={buttonClasses('primary', 'md')}>
            <PlusCircle size={18} aria-hidden />
            New event
          </Link>
        </header>

        {actionError && (
          <div
            role="alert"
            className="mt-6 rounded-[var(--radius-sm)] border border-danger/30 bg-danger-50 px-3.5 py-2.5 text-sm text-danger"
          >
            {actionError}
          </div>
        )}

        <div aria-live="polite">
          {outcome.status === 'loading' && <LoadingList />}

          {outcome.status === 'error' && (
            <EmptyOrError
              icon={<AlertCircle size={24} strokeWidth={1.75} aria-hidden />}
              title="We couldn't load your events"
              explanation="Something went wrong while reaching the CaterConnect service. Please try again."
              action={
                <button
                  type="button"
                  className={buttonClasses('primary', 'md')}
                  onClick={() => setReloadKey((key) => key + 1)}
                >
                  Try again
                </button>
              }
            />
          )}

          {outcome.status === 'ready' &&
            (outcome.events.length === 0 ? (
              <EmptyOrError
                icon={<CalendarPlus size={24} strokeWidth={1.75} aria-hidden />}
                title="No events yet"
                explanation="Create your first event and we will rank approved caterers against your requirements."
                action={
                  <Link to="/events/new" className={buttonClasses('primary', 'md')}>
                    Create your first event
                  </Link>
                }
              />
            ) : (
              <ul aria-label="Your events" className="mt-8 flex flex-col gap-4">
                {outcome.events.map((event) => (
                  <EventRow
                    key={event.id}
                    event={event}
                    confirming={confirmId === event.id}
                    deleting={deletingId === event.id}
                    onRequestDelete={() => {
                      setActionError(null);
                      setConfirmId(event.id);
                    }}
                    onCancelDelete={() => setConfirmId(null)}
                    onConfirmDelete={() => void handleDelete(event.id)}
                  />
                ))}
              </ul>
            ))}
        </div>
      </div>
    </div>
  );
}

function EventRow({
  event,
  confirming,
  deleting,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: {
  event: EventDto;
  confirming: boolean;
  deleting: boolean;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
}) {
  const meta = STATUS_META[event.status];
  const title = event.eventType ?? 'Untitled event';
  const metaParts = [
    formatEventDate(event.eventDate),
    event.city ?? 'City not set',
    event.guestCount != null ? `${formatNumber(event.guestCount)} guests` : 'Guest count not set',
  ];
  if (event.maxBudget != null) metaParts.push(`${formatRupees(event.maxBudget)} budget`);

  return (
    <li className="card">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-lg font-semibold text-ink">{title}</h2>
            <Badge tone={meta.tone}>{meta.label}</Badge>
          </div>
          <p className="mt-1.5 text-sm text-ink-muted">{metaParts.join(' · ')}</p>
          <p className="mt-1 text-xs text-ink-muted">Last updated {formatTimestamp(event.updatedAt)}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
          {event.status === 'DRAFT' && (
            <Link to={`/events/${event.id}/edit`} className={buttonClasses('primary', 'md')}>
              Resume
            </Link>
          )}
          {event.status === 'ACTIVE' && (
            <>
              <Link to={`/events/${event.id}/results`} className={buttonClasses('primary', 'md')}>
                View matches
              </Link>
              <Link to={`/events/${event.id}/edit`} className={buttonClasses('secondary', 'md')}>
                Revise
              </Link>
            </>
          )}
          {!confirming && (
            <button
              type="button"
              className={buttonClasses('secondary', 'md')}
              onClick={onRequestDelete}
              aria-label={`Delete ${title}`}
            >
              <Trash2 size={16} strokeWidth={1.75} className="text-danger" aria-hidden />
              Delete
            </button>
          )}
        </div>
      </div>

      {confirming && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-sm)] border border-danger/30 bg-danger-50 px-3.5 py-2.5">
          <p className="text-sm text-danger">Delete this event? This cannot be undone.</p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className={buttonClasses('danger', 'sm')}
              disabled={deleting}
              onClick={onConfirmDelete}
            >
              {deleting ? 'Deleting…' : 'Yes, delete'}
            </button>
            <button
              type="button"
              className={buttonClasses('secondary', 'sm')}
              disabled={deleting}
              onClick={onCancelDelete}
            >
              Keep event
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

function LoadingList() {
  return (
    <div role="status" aria-label="Loading your events">
      <p className="sr-only">Loading your events…</p>
      <div className="mt-8 flex flex-col gap-4" aria-hidden>
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className="animate-pulse rounded-[var(--radius-lg)] border border-line p-5"
            style={{ backgroundColor: 'var(--color-surface-raised)' }}
          >
            <div
              className="h-6 w-48 max-w-full rounded"
              style={{ backgroundColor: 'var(--color-surface-hover)' }}
            />
            <div
              className="mt-3 h-4 w-72 max-w-full rounded"
              style={{ backgroundColor: 'var(--color-surface-hover)' }}
            />
            <div
              className="mt-2 h-3 w-40 rounded"
              style={{ backgroundColor: 'var(--color-surface-hover)' }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function EmptyOrError({
  icon,
  title,
  explanation,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  explanation: string;
  action: React.ReactNode;
}) {
  return (
    <div className="mt-8 rounded-[var(--radius-lg)] border border-line px-6 py-16 text-center shadow-card"
      style={{ backgroundColor: 'var(--color-surface-raised)' }}
    >
      <span
        className="mx-auto flex h-12 w-12 items-center justify-center rounded-full"
        style={{ backgroundColor: 'rgba(214,173,101,0.1)', color: 'var(--color-primary)' }}
      >
        {icon}
      </span>
      <h2 className="mt-4 font-display text-xl font-semibold text-ink">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">{explanation}</p>
      <div className="mt-6 flex justify-center">{action}</div>
    </div>
  );
}
