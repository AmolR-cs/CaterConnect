/**
 * Amber "Match" chip — relevance out of 100, deliberately distinct from star ratings
 * (DESIGN_SYSTEM.md §7: the label is always "Match", never a rating).
 */
export function MatchChip({ score }: { score: number }) {
  return (
    <span className="inline-flex items-baseline gap-1 rounded-full border border-warning-50 bg-accent-50 px-2.5 py-1 text-accent-600">
      <span className="text-[11px] font-semibold uppercase tracking-wide">Match</span>
      <span className="text-sm font-semibold tabular-nums">{score}</span>
      <span className="sr-only">out of 100</span>
      <span aria-hidden="true" className="text-[11px] text-accent-600/80">
        /100
      </span>
    </span>
  );
}
