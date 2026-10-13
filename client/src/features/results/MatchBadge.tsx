import { MatchChip } from './MatchChip';

/** Match chip plus a small gauge bar — relevance out of 100, never a customer rating. */
export function MatchBadge({ score }: { score: number }) {
  return (
    <div className="flex w-24 shrink-0 flex-col items-end gap-1.5">
      <MatchChip score={score} />
      <span
        aria-hidden="true"
        className="h-1.5 w-full overflow-hidden rounded-full"
        style={{ backgroundColor: 'rgba(214,173,101,0.15)' }}
      >
        <span
          className="block h-full rounded-full"
          style={{
            width: `${score}%`,
            background: 'linear-gradient(90deg, var(--color-primary), var(--color-accent))',
          }}
        />
      </span>
    </div>
  );
}
