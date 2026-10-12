import { MatchChip } from './MatchChip';

/** Chip plus a small gauge — relevance out of 100, never a customer rating. */
export function MatchBadge({ score }: { score: number }) {
  return (
    <div className="flex w-24 shrink-0 flex-col items-end gap-1.5">
      <MatchChip score={score} />
      <span aria-hidden="true" className="h-1.5 w-full overflow-hidden rounded-full bg-accent-50">
        <span className="block h-full rounded-full bg-accent" style={{ width: `${score}%` }} />
      </span>
    </div>
  );
}
