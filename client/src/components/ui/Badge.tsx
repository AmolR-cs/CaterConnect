import type { ReactNode } from 'react';

/**
 * Phase J — dark theme Badge with champagne-gold primary tone.
 * All tones use dark-aware CSS variable backgrounds.
 */
type BadgeTone = 'neutral' | 'primary' | 'secondary' | 'accent';

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral:   'bg-[var(--color-surface-hover)] text-[var(--color-ink-muted)] border-[var(--color-line)]',
  primary:   'bg-primary/15 text-primary border-primary/30',
  secondary: 'bg-[var(--color-success-50)] text-[var(--color-success)] border-[var(--color-success)]/20',
  accent:    'bg-[var(--color-warning-50)] text-[var(--color-warning)] border-[var(--color-warning)]/25',
};

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: BadgeTone }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONE_CLASSES[tone]}`}
    >
      {children}
    </span>
  );
}
