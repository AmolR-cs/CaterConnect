import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';

import type { UserRole } from '@caterconnect/shared';

import { useAuth } from '../../lib/auth';

interface RequireRoleProps {
  role: UserRole | UserRole[];
  children: ReactNode;
}

/** Client-side UX guard only — the server enforces authorization on every private route. */
export function RequireRole({ role, children }: RequireRoleProps) {
  const { user, status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <div className="container-app py-16">
        <p
          role="status"
          className="rounded-[var(--radius-md)] border border-line bg-surface p-6 text-sm text-ink-muted shadow-card"
        >
          Checking your session…
        </p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/signin" replace state={{ from: location.pathname + location.search }} />;
  }

  const allowed = Array.isArray(role) ? role : [role];
  if (!allowed.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
