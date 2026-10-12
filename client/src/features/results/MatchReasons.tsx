import { Check } from 'lucide-react';

/** The engine's explanation reasons, rendered verbatim (ARCHITECTURE.md §6.6). */
export function MatchReasons({ reasons }: { reasons: string[] }) {
  return (
    <ul className="flex flex-col gap-1.5">
      {reasons.map((reason) => (
        <li key={reason} className="flex items-start gap-2 text-sm text-ink">
          <Check size={15} strokeWidth={2.5} aria-hidden className="mt-0.5 shrink-0 text-secondary" />
          {reason}
        </li>
      ))}
    </ul>
  );
}
