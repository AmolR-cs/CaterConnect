import type { ScoreFactors } from '@caterconnect/shared';

import { buildFactorRows, formatFactorPoints } from './scoreFactors';

/**
 * The seven documented factors with the points the server awarded. The weight beside each is a
 * display denominator only — the client never recalculates a score (AGENTS.md §3.5).
 */
export function FactorRows({ factors }: { factors: ScoreFactors }) {
  return (
    <dl className="flex flex-col gap-2.5">
      {buildFactorRows(factors).map((row) => (
        <div key={row.key} className="grid grid-cols-[1fr_auto] items-center gap-x-3">
          <dt className="text-sm text-ink">{row.label}</dt>
          <dd className="text-sm font-medium tabular-nums text-ink-muted">
            {formatFactorPoints(row.awarded)}
            <span aria-hidden className="text-ink-muted/70">
              /{row.max}
            </span>
            <span className="sr-only"> out of {row.max} points</span>
          </dd>
          <span
            aria-hidden
            className="col-span-2 mt-1 h-1.5 overflow-hidden rounded-full bg-primary-100"
          >
            <span
              className="block h-full rounded-full bg-primary"
              style={{ width: `${Math.min(100, (row.awarded / row.max) * 100)}%` }}
            />
          </span>
        </div>
      ))}
    </dl>
  );
}
