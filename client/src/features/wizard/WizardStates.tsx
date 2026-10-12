import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { buttonClasses } from '../../components/ui/buttonStyles';

export function WizardLoading() {
  return (
    <div className="container-app py-16">
      <div
        role="status"
        aria-label="Loading your event"
        className="mx-auto max-w-3xl animate-pulse rounded-[var(--radius-lg)] border border-line bg-surface p-6 shadow-card sm:p-8"
      >
        <div className="h-3 w-24 rounded bg-canvas" />
        <div className="mt-4 h-7 w-56 rounded bg-canvas" />
        <div className="mt-8 h-11 w-full rounded bg-canvas" />
        <div className="mt-4 h-11 w-full rounded bg-canvas" />
      </div>
    </div>
  );
}

interface StatusPanelProps {
  heading: string;
  message: string;
  links?: { to: string; label: string }[];
}

export function StatusPanel({ heading, message, links = [] }: StatusPanelProps) {
  return (
    <div className="container-app py-16">
      <div className="mx-auto max-w-xl rounded-[var(--radius-lg)] border border-line bg-surface p-6 text-center shadow-card sm:p-8">
        <h1 className="heading-display text-2xl">{heading}</h1>
        <p className="mt-2 text-sm text-ink-muted">{message}</p>
        {links.length > 0 && (
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {links.map((link) => (
              <Link key={link.to} to={link.to} className={buttonClasses('secondary', 'md')}>
                {link.label}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const NOTICE_TONES = {
  success: 'border-secondary/30 bg-secondary-50 text-secondary-600',
  error: 'border-danger/30 bg-danger-50 text-danger',
  info: 'border-primary/20 bg-primary-50 text-primary',
} as const;

export type NoticeTone = keyof typeof NOTICE_TONES;

export function PanelNotice({ tone, children }: { tone: NoticeTone; children: ReactNode }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-[var(--radius-sm)] border px-3.5 py-2.5 text-sm ${NOTICE_TONES[tone]}`}
    >
      {children}
    </div>
  );
}
