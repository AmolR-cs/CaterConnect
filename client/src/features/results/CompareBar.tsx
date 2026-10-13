import { buttonClasses } from '../../components/ui/buttonStyles';
import { MAX_COMPARE } from './compareRows';

interface CompareBarProps {
  selectedCount: number;
  onCompare: () => void;
  onClear: () => void;
}

/** Sticky action bar shown while caterers are selected for comparison. */
export function CompareBar({ selectedCount, onCompare, onClear }: CompareBarProps) {
  const ready = selectedCount >= 2;
  const hint = !ready
    ? ' — choose at least two to compare'
    : selectedCount >= MAX_COMPARE
      ? ' — remove one to choose a different caterer'
      : '';

  return (
    <div className="sticky bottom-4 z-30 mt-6 flex flex-wrap items-center gap-3 rounded-[var(--radius-lg)] border border-primary/30 bg-[var(--color-surface-raised)] px-4 py-3 shadow-pop backdrop-blur-md sm:px-5">
      <p className="text-sm text-ink" aria-live="polite">
        <span className="font-semibold tabular-nums">{selectedCount}</span> of {MAX_COMPARE} selected
        {hint}
      </p>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <button type="button" className={buttonClasses('ghost', 'md')} onClick={onClear}>
          Clear selection
        </button>
        <button
          type="button"
          className={buttonClasses('primary', 'md')}
          onClick={onCompare}
          disabled={!ready}
        >
          Compare
        </button>
      </div>
    </div>
  );
}
