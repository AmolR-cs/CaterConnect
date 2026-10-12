import type { ReactNode } from 'react';

type BadgeTone = 'neutral' | 'primary' | 'secondary' | 'accent';

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'border-line bg-canvas text-ink-muted',
  primary: 'border-primary-100 bg-primary-50 text-primary',
  secondary: 'border-secondary-50 bg-secondary-50 text-secondary-600',
  accent: 'border-warning-50 bg-warning-50 text-accent-600',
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
