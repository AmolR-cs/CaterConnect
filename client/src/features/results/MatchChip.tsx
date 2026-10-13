/**
 * Phase J — Champagne gold Match chip (dark theme).
 * Label is always "Match" — never a rating (DESIGN_SYSTEM.md §7).
 */
export function MatchChip({ score }: { score: number }) {
  return (
    <span
      className="inline-flex items-baseline gap-1 rounded-full px-2.5 py-1"
      style={{
        backgroundColor: 'rgba(214,173,101,0.15)',
        border: '1px solid rgba(214,173,101,0.3)',
        color: 'var(--color-primary)',
      }}
    >
      <span className="text-[11px] font-semibold uppercase tracking-wide">Match</span>
      <span className="text-sm font-semibold tabular-nums">{score}</span>
      <span className="sr-only">out of 100</span>
      <span aria-hidden="true" className="text-[11px]" style={{ opacity: 0.7 }}>
        /100
      </span>
    </span>
  );
}
