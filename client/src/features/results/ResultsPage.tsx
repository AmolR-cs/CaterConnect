import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';

import { daysUntilEvent } from '@caterconnect/shared';

import { ApiError } from '../../lib/api';
import { fetchRecommendations } from '../../lib/events';
import type { RecommendationItem, RecommendationResult } from '../../lib/events';
import { SendEnquiryModal } from '../workflow/SendEnquiryModal';
import { CompareBar } from './CompareBar';
import { CompareDialog } from './CompareDialog';
import { ExclusionsBreakdown } from './ExclusionsBreakdown';
import { RecommendationCard } from './RecommendationCard';
import { RequirementsSummary } from './RequirementsSummary';
import { NoCaterersAboveMinimum, NoEligibleCaterers } from './ResultsEmptyStates';
import { ResultsControls } from './ResultsControls';
import { ResultsError, ResultsLoading } from './ResultsStates';
import type { ResultsErrorKind } from './ResultsStates';
import { MAX_COMPARE } from './compareRows';
import { useResultsQuery } from './useResultsQuery';

type Outcome =
  | { status: 'loading' }
  | { status: 'error'; kind: ResultsErrorKind; message: string }
  | { status: 'ready'; result: RecommendationResult };

export function ResultsPage() {
  const { id: idParam } = useParams<{ id: string }>();
  const parsedId = Number(idParam);
  const eventId = Number.isInteger(parsedId) && parsedId >= 1 ? parsedId : null;

  const { sort, minScore, updateParams } = useResultsQuery();

  const [outcome, setOutcome] = useState<Outcome>({ status: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [enquiryTarget, setEnquiryTarget] = useState<RecommendationItem | null>(null);

  useEffect(() => {
    setSelectedIds([]);
    setCompareOpen(false);
    setEnquiryTarget(null);
  }, [eventId]);

  useEffect(() => {
    if (eventId === null) {
      setOutcome({ status: 'error', kind: 'missing', message: 'This event could not be found.' });
      return;
    }
    const controller = new AbortController();
    setOutcome({ status: 'loading' });
    fetchRecommendations(eventId, { sort, minScore }, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setOutcome({ status: 'ready', result });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiError && error.status === 409) {
          setOutcome({ status: 'error', kind: 'conflict', message: error.message });
        } else if (error instanceof ApiError && error.status === 404) {
          setOutcome({
            status: 'error',
            kind: 'missing',
            message: 'This event could not be found — it may have been deleted.',
          });
        } else {
          setOutcome({
            status: 'error',
            kind: 'failed',
            message: 'Something went wrong while reaching the CaterConnect service. Please try again.',
          });
        }
      });
    return () => controller.abort();
  }, [eventId, sort, minScore, reloadKey]);

  const toggleCompare = useCallback((catererId: number) => {
    setSelectedIds((previous) =>
      previous.includes(catererId)
        ? previous.filter((id) => id !== catererId)
        : [...previous, catererId]
    );
  }, []);

  if (outcome.status === 'loading') {
    return <ResultsLoading />;
  }

  if (outcome.status === 'error') {
    return (
      <ResultsError
        kind={outcome.kind}
        message={outcome.message}
        eventId={eventId}
        onRetry={() => setReloadKey((key) => key + 1)}
      />
    );
  }

  const { result } = outcome;
  const excludedCount = result.totalApproved - result.totalEligible;
  const minScoreLabel = minScore ?? 0;
  const daysUntil =
    result.event.eventDate !== null ? daysUntilEvent(result.event.eventDate, new Date()) : null;
  // Filter, not sort: the comparison keeps the server's rank order.
  const selectedItems = result.results.filter((item) => selectedIds.includes(item.catererId));

  return (
    <div
      className="container-app py-10 sm:py-12"
      style={{ backgroundColor: 'var(--color-bg)' }}
    >
      <header className="max-w-2xl">
        <p className="eyebrow">Recommended caterers</p>
        <h1
          className="heading-display mt-2 text-3xl sm:text-4xl"
          style={{ color: 'var(--color-ink)' }}
        >
          Your matches
        </h1>
        <p className="mt-3" style={{ color: 'var(--color-ink-muted)' }}>
          Ranked by how well each caterer's profile fits your requirements. Match scores express
          relevance — they are not ratings or a guarantee of availability.
        </p>
      </header>

      <div className="mt-8">
        <RequirementsSummary event={result.event} />
      </div>

      <ResultsControls
        sort={sort}
        minScore={minScore}
        shownCount={result.results.length}
        totalEligible={result.totalEligible}
        totalApproved={result.totalApproved}
        onChange={updateParams}
      />

      <div className="mt-6">
        {result.totalEligible === 0 ? (
          <NoEligibleCaterers result={result} />
        ) : result.results.length === 0 ? (
          <NoCaterersAboveMinimum
            minScore={minScoreLabel}
            totalEligible={result.totalEligible}
            onClear={() => updateParams({ minScore: null })}
          />
        ) : (
          <>
            <div className="grid gap-6 lg:grid-cols-2">
              {result.results.map((item) => {
                const guestCount = result.event.guestCount;
                const guestSuffix = guestCount ? ` for ${guestCount} guests` : '';
                const costText =
                  item.estimatedMinCost != null
                    ? item.estimatedMaxCost != null && item.estimatedMaxCost !== item.estimatedMinCost
                      ? `Est. ₹${item.estimatedMinCost.toLocaleString('en-IN')}–₹${item.estimatedMaxCost.toLocaleString('en-IN')}${guestSuffix}`
                      : `Est. ₹${item.estimatedMinCost.toLocaleString('en-IN')}${guestSuffix}`
                    : 'Price on request';

                return (
                  <div key={item.catererId} className="flex flex-col">
                    <RecommendationCard
                      item={item}
                      daysUntilEvent={daysUntil}
                      compareSelected={selectedIds.includes(item.catererId)}
                      compareDisabled={
                        !selectedIds.includes(item.catererId) && selectedItems.length >= MAX_COMPARE
                      }
                      onToggleCompare={toggleCompare}
                      onSendEnquiry={setEnquiryTarget}
                    />
                    <div
                      className="mt-2 flex flex-wrap items-center justify-between gap-1 px-1 text-sm font-semibold"
                      style={{ color: 'var(--color-primary)' }}
                    >
                      <span>Estimated cost: {costText}</span>
                      {item.estimatedMinCost != null && (
                        <span className="text-xs font-normal" style={{ color: 'var(--color-ink-muted)' }}>
                          (Estimate only, not a confirmed price)
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {selectedItems.length > 0 && (
              <CompareBar
                selectedCount={selectedItems.length}
                onCompare={() => setCompareOpen(true)}
                onClear={() => setSelectedIds([])}
              />
            )}

            {excludedCount > 0 && (
              <div className="mt-6">
                <ExclusionsBreakdown
                  event={result.event}
                  filtersFailed={result.filtersFailed}
                  excludedCount={excludedCount}
                />
              </div>
            )}
            <p className="mt-6 text-xs text-ink-muted">
              Match scores express how well each caterer's listed profile fits your requirements —
              they are not ratings or a guarantee of availability.
            </p>
          </>
        )}
      </div>

      {compareOpen && selectedItems.length > 0 && (
        <CompareDialog
          items={selectedItems}
          daysUntilEvent={daysUntil}
          onClose={() => setCompareOpen(false)}
        />
      )}

      {enquiryTarget && eventId !== null && (
        <SendEnquiryModal
          catererId={enquiryTarget.catererId}
          catererName={enquiryTarget.businessName}
          initialEventId={eventId}
          onClose={() => setEnquiryTarget(null)}
        />
      )}
    </div>
  );
}
