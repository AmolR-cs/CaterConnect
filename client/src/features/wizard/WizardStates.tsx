import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { buttonClasses } from '../../components/ui/buttonStyles';

export function WizardLoading() {
  return (
    <div className="container-app py-16" style={{ backgroundColor: 'var(--color-bg)' }}>
      <div
        role="status"
        aria-label="Loading your event"
        className="mx-auto max-w-3xl animate-pulse rounded-[var(--radius-lg)] p-6 sm:p-8"
        style={{
          backgroundColor: 'var(--color-surface-raised)',
          border: '1px solid var(--color-line)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div
          className="h-3 w-24 rounded"
          style={{ backgroundColor: 'var(--color-surface-hover)' }}
        />
        <div
          className="mt-4 h-7 w-56 rounded"
          style={{ backgroundColor: 'var(--color-surface-hover)' }}
        />
        <div
          className="mt-8 h-11 w-full rounded"
          style={{ backgroundColor: 'var(--color-surface-hover)' }}
        />
        <div
          className="mt-4 h-11 w-full rounded"
          style={{ backgroundColor: 'var(--color-surface-hover)' }}
        />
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
    <div className="container-app py-16" style={{ backgroundColor: 'var(--color-bg)' }}>
      <div
        className="mx-auto max-w-xl rounded-[var(--radius-lg)] p-6 text-center sm:p-8"
        style={{
          backgroundColor: 'var(--color-surface-raised)',
          border: '1px solid var(--color-line)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <h1
          className="font-display text-2xl font-semibold"
          style={{ color: 'var(--color-ink)' }}
        >
          {heading}
        </h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--color-ink-muted)' }}>
          {message}
        </p>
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

/** Dark-theme notice panel tones */
const NOTICE_STYLES = {
  success: {
    border: '1px solid rgba(46,184,154,0.3)',
    backgroundColor: 'var(--color-success-50)',
    color: 'var(--color-success)',
  },
  error: {
    border: '1px solid rgba(224,82,82,0.3)',
    backgroundColor: 'var(--color-danger-50)',
    color: 'var(--color-danger)',
  },
  info: {
    border: '1px solid rgba(214,173,101,0.25)',
    backgroundColor: 'rgba(214,173,101,0.08)',
    color: 'var(--color-primary)',
  },
} as const;

export type NoticeTone = keyof typeof NOTICE_STYLES;

export function PanelNotice({ tone, children }: { tone: NoticeTone; children: ReactNode }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className="rounded-[var(--radius-sm)] px-3.5 py-2.5 text-sm"
      style={NOTICE_STYLES[tone]}
    >
      {children}
    </div>
  );
}
