import { AlertCircle, SearchX } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';

import { CITIES, CUISINES, EVENT_TYPES } from '@caterconnect/shared';

import { buttonClasses } from '../../components/ui/buttonStyles';
import { CatererCard } from './CatererCard';
import { fetchCaterers } from './api';
import type { CatererListResult } from './api';

type Outcome = { status: 'loading' } | { status: 'error' } | { status: 'ready'; result: CatererListResult };

const LABEL_CLASSES = 'mb-1.5 block text-sm font-medium';

export function DiscoveryPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const q = searchParams.get('q')?.trim() ?? '';
  const city = searchParams.get('city') ?? '';
  const cuisine = searchParams.get('cuisine') ?? '';
  const eventType = searchParams.get('eventType') ?? '';
  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);

  const [searchInput, setSearchInput] = useState(q);
  const [reloadKey, setReloadKey] = useState(0);
  const [outcome, setOutcome] = useState<Outcome>({ status: 'loading' });

  const updateParams = useCallback(
    (changes: Record<string, string | null>) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(changes)) {
          if (value == null || value === '') {
            next.delete(key);
          } else {
            next.set(key, value);
          }
        }
        return next;
      });
    },
    [setSearchParams]
  );

  const applySearch = useCallback(
    (value: string) => {
      updateParams({ q: value.trim() || null, page: null });
    },
    [updateParams]
  );

  // Keep the visible input in sync when the URL changes elsewhere (e.g. Clear filters).
  useEffect(() => {
    setSearchInput(q);
  }, [q]);

  // Debounce typing into the URL so the API is not hit on every keystroke.
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === q) return;
    const timer = window.setTimeout(() => applySearch(searchInput), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, q, applySearch]);

  useEffect(() => {
    const controller = new AbortController();
    setOutcome({ status: 'loading' });
    fetchCaterers({ q, city, cuisine, eventType, page }, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setOutcome({ status: 'ready', result });
      })
      .catch(() => {
        if (!controller.signal.aborted) setOutcome({ status: 'error' });
      });
    return () => controller.abort();
  }, [q, city, cuisine, eventType, page, reloadKey]);

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    applySearch(searchInput);
  }

  function clearFilters() {
    setSearchParams(new URLSearchParams());
  }

  const hasActiveFilters = Boolean(q || city || cuisine || eventType);

  return (
    <div className="container-app py-10 sm:py-12" style={{ backgroundColor: 'var(--color-bg)' }}>
      <header className="max-w-2xl">
        <p className="eyebrow">Caterer discovery</p>
        <h1 className="heading-display mt-2 text-3xl sm:text-4xl">Find caterers for your event</h1>
        <p className="mt-3 text-ink-muted">
          Browse caterer listings approved by the CaterConnect team. Indicative prices are shared
          by caterers and confirmed in your quote.
        </p>
      </header>

      <form
        role="search"
        aria-label="Filter caterers"
        className="mt-8 rounded-[var(--radius-lg)] p-4 sm:p-5"
        style={{
          backgroundColor: 'var(--color-surface-raised)',
          border: '1px solid var(--color-line)',
          boxShadow: 'var(--shadow-card)',
        }}
        onSubmit={handleSearchSubmit}
      >
        <div className="grid gap-4 md:grid-cols-[2fr_1fr_1fr_1fr]">
          <div>
            <label
              htmlFor="discovery-search"
              className={LABEL_CLASSES}
              style={{ color: 'var(--color-ink)' }}
            >
              Search by name
            </label>
            <input
              id="discovery-search"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="e.g. Spice Route Kitchen"
              className="input-base placeholder:text-ink-muted/60"
            />
          </div>

          <div>
            <label
              htmlFor="discovery-city"
              className={LABEL_CLASSES}
              style={{ color: 'var(--color-ink)' }}
            >
              City
            </label>
            <select
              id="discovery-city"
              value={city}
              onChange={(event) => updateParams({ city: event.target.value, page: null })}
              className="input-base cursor-pointer"
            >
              <option value="">All cities</option>
              {CITIES.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="discovery-cuisine"
              className={LABEL_CLASSES}
              style={{ color: 'var(--color-ink)' }}
            >
              Cuisine
            </label>
            <select
              id="discovery-cuisine"
              value={cuisine}
              onChange={(event) => updateParams({ cuisine: event.target.value, page: null })}
              className="input-base cursor-pointer"
            >
              <option value="">All cuisines</option>
              {CUISINES.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="discovery-event-type"
              className={LABEL_CLASSES}
              style={{ color: 'var(--color-ink)' }}
            >
              Occasion
            </label>
            <select
              id="discovery-event-type"
              value={eventType}
              onChange={(event) => updateParams({ eventType: event.target.value, page: null })}
              className="input-base cursor-pointer"
            >
              <option value="">All occasions</option>
              {EVENT_TYPES.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
        </div>
      </form>

      <div aria-live="polite" className="mt-8">
        {outcome.status === 'loading' && <LoadingGrid />}

        {outcome.status === 'error' && (
          <EmptyOrError
            icon={<AlertCircle size={24} strokeWidth={1.75} aria-hidden />}
            title="We couldn't load caterers"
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
          (outcome.result.items.length === 0 ? (
            <EmptyOrError
              icon={<SearchX size={24} strokeWidth={1.75} aria-hidden />}
              title="No caterers match your filters"
              explanation="Try a different city, cuisine, or occasion, or clear your filters to see every listed caterer."
              action={
                <button type="button" className={buttonClasses('secondary', 'md')} onClick={clearFilters}>
                  Clear all filters
                </button>
              }
            />
          ) : (
            <>
              <p className="text-sm text-ink-muted">
                Showing {outcome.result.items.length} of {outcome.result.total} caterer
                {outcome.result.total === 1 ? '' : 's'}
                {hasActiveFilters ? ' matching your filters' : ''}
              </p>
              <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {outcome.result.items.map((caterer) => (
                  <CatererCard key={caterer.id} caterer={caterer} />
                ))}
              </div>
              <Pagination
                page={outcome.result.page}
                pageCount={outcome.result.pageCount}
                onChange={(next) => updateParams({ page: next === 1 ? null : String(next) })}
              />
            </>
          ))}
      </div>
    </div>
  );
}

function Pagination({
  page,
  pageCount,
  onChange,
}: {
  page: number;
  pageCount: number;
  onChange: (page: number) => void;
}) {
  if (pageCount <= 1) return null;

  return (
    <nav className="mt-8 flex items-center justify-between gap-4" aria-label="Caterer pages">
      <button
        type="button"
        className={buttonClasses('secondary', 'md')}
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        Previous
      </button>
      <p className="text-sm text-ink-muted" aria-current="page">
        Page {page} of {pageCount}
      </p>
      <button
        type="button"
        className={buttonClasses('secondary', 'md')}
        disabled={page >= pageCount}
        onClick={() => onChange(page + 1)}
      >
        Next
      </button>
    </nav>
  );
}

function LoadingGrid() {
  return (
    <div role="status" aria-label="Loading caterers">
      <p className="sr-only">Loading caterers…</p>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className="animate-pulse rounded-[var(--radius-lg)] p-5"
            style={{
              border: '1px solid var(--color-line)',
              backgroundColor: 'var(--color-surface-raised)',
            }}
          >
            <div
              className="h-40 rounded-[var(--radius-md)]"
              style={{ backgroundColor: 'var(--color-surface-hover)' }}
            />
            <div
              className="mt-4 h-5 w-3/4 rounded"
              style={{ backgroundColor: 'var(--color-surface-hover)' }}
            />
            <div
              className="mt-2 h-4 w-1/2 rounded"
              style={{ backgroundColor: 'var(--color-surface-hover)' }}
            />
            <div
              className="mt-4 h-4 w-2/3 rounded"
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
    <div
      className="rounded-[var(--radius-lg)] px-6 py-16 text-center shadow-card"
      style={{
        backgroundColor: 'var(--color-surface-raised)',
        border: '1px solid var(--color-line)',
      }}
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
