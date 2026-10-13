import type { RecommendationSort } from '@caterconnect/shared';

const SELECT_CLASSES =
  'h-11 w-full rounded-[var(--radius-sm)] border border-[var(--color-input-border)] bg-[var(--color-surface)] px-3 text-[15px] text-ink transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25 cursor-pointer';
const LABEL_CLASSES = 'mb-1.5 block text-sm font-medium text-ink';

const MIN_SCORE_OPTIONS = [
  { value: '', label: 'Any score' },
  { value: '60', label: '60 and above' },
  { value: '70', label: '70 and above' },
  { value: '80', label: '80 and above' },
  { value: '90', label: '90 and above' },
];

interface ResultsControlsProps {
  sort: RecommendationSort;
  minScore: number | undefined;
  shownCount: number;
  totalEligible: number;
  totalApproved: number;
  onChange: (changes: Record<string, string | null>) => void;
}

/** Sort and minimum-match controls; both are applied by the server, never re-ranked here. */
export function ResultsControls({
  sort,
  minScore,
  shownCount,
  totalEligible,
  totalApproved,
  onChange,
}: ResultsControlsProps) {
  return (
    <div className="mt-6 flex flex-wrap items-end gap-4 rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] p-4 shadow-card sm:p-5">
      <div>
        <label htmlFor="results-sort" className={LABEL_CLASSES}>
          Sort by
        </label>
        <select
          id="results-sort"
          value={sort}
          onChange={(event) =>
            onChange({ sort: event.target.value === 'score' ? null : event.target.value })
          }
          className={SELECT_CLASSES}
        >
          <option value="score">Best match</option>
          <option value="price">Lowest price</option>
        </select>
      </div>
      <div>
        <label htmlFor="results-min-score" className={LABEL_CLASSES}>
          Minimum match
        </label>
        <select
          id="results-min-score"
          value={minScore === undefined ? '' : String(minScore)}
          onChange={(event) => onChange({ minScore: event.target.value || null })}
          className={SELECT_CLASSES}
        >
          {MIN_SCORE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
      <p className="ml-auto text-sm text-ink-muted" aria-live="polite">
        {shownCount} of {totalEligible} eligible caterer{totalEligible === 1 ? '' : 's'}
        {' · '}
        {totalApproved} approved caterer{totalApproved === 1 ? '' : 's'} evaluated
      </p>
    </div>
  );
}
