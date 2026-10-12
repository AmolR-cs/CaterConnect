import type { ScoreFactors } from '@caterconnect/shared';

import { FactorRows } from './FactorRows';

/** Collapsed by default so result cards stay scannable. */
export function FactorBreakdown({ factors }: { factors: ScoreFactors }) {
  return (
    <details className="rounded-[var(--radius-sm)] border border-line bg-canvas/70 p-3.5">
      <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wide text-ink-muted">
        How this score is built
      </summary>
      <div className="mt-3">
        <FactorRows factors={factors} />
      </div>
      <p className="mt-3 text-xs text-ink-muted">
        The matching engine awards these points out of 100. A factor at 0 means the caterer's
        listing is missing that detail — it is never counted as a positive.
      </p>
    </details>
  );
}
