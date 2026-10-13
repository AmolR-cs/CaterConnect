import { AlertCircle, UtensilsCrossed } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { buttonClasses } from '../../components/ui/buttonStyles';

function StatusPanel({
  icon,
  title,
  explanation,
  action,
}: {
  icon: ReactNode;
  title: string;
  explanation: string;
  action: ReactNode;
}) {
  return (
    <div
      className="rounded-[var(--radius-lg)] px-6 py-16 text-center shadow-card"
      style={{
        backgroundColor: 'var(--color-surface-raised)',
        border: '1px solid var(--color-line)',
      }}
    >
      <span
        className="mx-auto flex h-12 w-12 items-center justify-center rounded-full"
        style={{ backgroundColor: 'rgba(214,173,101,0.1)', color: 'var(--color-primary)' }}
      >
        {icon}
      </span>
      <h1 className="mt-4 font-display text-xl font-semibold text-ink">{title}</h1>
      <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">{explanation}</p>
      <div className="mt-6 flex justify-center">{action}</div>
    </div>
  );
}

export function ProfileLoading() {
  return (
    <div
      className="container-app max-w-4xl py-10"
      role="status"
      aria-label="Loading caterer profile"
    >
      <p className="sr-only">Loading caterer profile…</p>
      <div
        className="animate-pulse rounded-[var(--radius-lg)] p-6 shadow-card"
        style={{
          backgroundColor: 'var(--color-surface-raised)',
          border: '1px solid var(--color-line)',
        }}
      >
        <div
          className="h-8 w-2/3 rounded"
          style={{ backgroundColor: 'var(--color-surface-hover)' }}
        />
        <div
          className="mt-3 h-4 w-1/2 rounded"
          style={{ backgroundColor: 'var(--color-surface-hover)' }}
        />
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <div
            className="h-20 rounded-[var(--radius-md)]"
            style={{ backgroundColor: 'var(--color-surface-hover)' }}
          />
          <div
            className="h-20 rounded-[var(--radius-md)]"
            style={{ backgroundColor: 'var(--color-surface-hover)' }}
          />
          <div
            className="h-20 rounded-[var(--radius-md)]"
            style={{ backgroundColor: 'var(--color-surface-hover)' }}
          />
        </div>
        <div
          className="mt-6 h-24 rounded-[var(--radius-md)]"
          style={{ backgroundColor: 'var(--color-surface-hover)' }}
        />
      </div>
    </div>
  );
}

/**
 * Shown for a 404 — which also covers caterers that are pending review or suspended, since
 * only APPROVED profiles are served publicly (ARCHITECTURE.md §5).
 */
export function ProfileNotAvailable() {
  return (
    <div className="container-app py-16">
      <StatusPanel
        icon={<UtensilsCrossed size={24} strokeWidth={1.75} aria-hidden />}
        title="This caterer profile is not available"
        explanation="The profile may have been removed or is awaiting review. Browse other caterers on the platform."
        action={
          <Link to="/discover" className={buttonClasses('primary', 'md')}>
            Browse caterers
          </Link>
        }
      />
    </div>
  );
}

export function ProfileError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="container-app py-16">
      <StatusPanel
        icon={<AlertCircle size={24} strokeWidth={1.75} aria-hidden />}
        title="We couldn't load this profile"
        explanation="Something went wrong while reaching the CaterConnect service. Please try again."
        action={
          <button type="button" className={buttonClasses('primary', 'md')} onClick={onRetry}>
            Try again
          </button>
        }
      />
    </div>
  );
}
