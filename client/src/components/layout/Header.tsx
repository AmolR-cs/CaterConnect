import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';

import { BrandMark } from './BrandMark';
import { NotificationBell } from './NotificationBell';
import { WorkspaceSwitcher } from './WorkspaceSwitcher';
import { useAuth } from '../../lib/auth';
import { useWorkspace } from '../../lib/workspace';
import { stripDemo } from '../../lib/format';

const NAV_LINKS = [
  { to: '/discover', label: 'Discover' },
  { to: '/#how-it-works', label: 'How It Works' },
];

/** Active-link style for nav items */
const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  isActive
    ? 'text-sm font-semibold text-primary'
    : 'text-sm font-medium text-ink-muted transition-colors hover:text-ink';

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, status, signOut } = useAuth();
  const { activeWorkspace } = useWorkspace();

  const closeMenu = () => setMenuOpen(false);

  return (
    <header
      className="sticky top-0 z-40 border-b border-[var(--color-line)]"
      style={{ backgroundColor: 'rgba(32, 33, 36, 0.92)', backdropFilter: 'blur(12px)' }}
    >
      <div className="container-app flex h-16 items-center justify-between gap-4">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2.5 shrink-0" aria-label="CaterConnect home">
          <BrandMark />
          <span
            className="font-display text-lg font-semibold tracking-tight"
            style={{ color: 'var(--color-ink)' }}
          >
            Cater<span style={{ color: 'var(--color-primary)' }}>Connect</span>
          </span>
        </Link>

        {/* Desktop nav */}
        <nav aria-label="Main" className="hidden items-center gap-6 md:flex">
          {NAV_LINKS.map((link) => (
            <NavLink key={link.label} to={link.to} className={navLinkClass} end={link.to === '/'}>
              {link.label}
            </NavLink>
          ))}
          {user?.role === 'CUSTOMER' && (
            <NavLink to="/dashboard" className={navLinkClass}>
              Dashboard
            </NavLink>
          )}
          {activeWorkspace === 'caterer' && user?.role === 'CATERER' && (
            <NavLink to="/dashboard" className={navLinkClass}>
              Business
            </NavLink>
          )}
          {(activeWorkspace === 'customer' || user?.role === 'CUSTOMER') &&
            (user?.role === 'CUSTOMER' || user?.role === 'CATERER') && (
              <NavLink to="/events" className={navLinkClass}>
                My Events
              </NavLink>
            )}
          {user && (user.role === 'CUSTOMER' || user.role === 'CATERER') && (
            <>
              <NavLink to="/enquiries" className={navLinkClass}>
                Enquiries
              </NavLink>
              <NavLink to="/agreements" className={navLinkClass}>
                Agreements
              </NavLink>
            </>
          )}
          {user?.role === 'ADMIN' && (
            <>
              <NavLink to="/dashboard" className={navLinkClass}>
                Dashboard
              </NavLink>
              <NavLink to="/admin" className={navLinkClass}>
                Moderation
              </NavLink>
            </>
          )}
        </nav>

        {/* Desktop auth controls */}
        <div className="hidden items-center gap-3 md:flex">
          {status === 'ready' && user ? (
            <>
              <span
                className="max-w-[160px] truncate text-sm font-medium"
                style={{ color: 'var(--color-ink-muted)' }}
                title={user.email}
              >
                {stripDemo(user.fullName)}
              </span>
              <NotificationBell />
              <WorkspaceSwitcher />
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex h-9 items-center rounded-[var(--radius-sm)] px-4 text-sm font-medium transition-colors"
                style={{
                  border: '1px solid var(--color-line)',
                  color: 'var(--color-ink-muted)',
                }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--color-line-strong)';
                  (e.currentTarget as HTMLButtonElement).style.color = 'var(--color-ink)';
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--color-line)';
                  (e.currentTarget as HTMLButtonElement).style.color = 'var(--color-ink-muted)';
                }}
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link
                to="/signin"
                className="text-sm font-medium transition-colors"
                style={{ color: 'var(--color-ink-muted)' }}
                onMouseEnter={(e) =>
                  ((e.currentTarget as HTMLAnchorElement).style.color = 'var(--color-ink)')
                }
                onMouseLeave={(e) =>
                  ((e.currentTarget as HTMLAnchorElement).style.color = 'var(--color-ink-muted)')
                }
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="inline-flex h-9 items-center rounded-[var(--radius-sm)] px-4 text-sm font-semibold shadow-soft transition-all"
                style={{ backgroundColor: 'var(--color-primary)', color: 'var(--color-canvas)' }}
                onMouseEnter={(e) =>
                  ((e.currentTarget as HTMLAnchorElement).style.backgroundColor =
                    'var(--color-primary-hover)')
                }
                onMouseLeave={(e) =>
                  ((e.currentTarget as HTMLAnchorElement).style.backgroundColor =
                    'var(--color-primary)')
                }
              >
                Get Started
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-sm)] md:hidden"
          style={{ color: 'var(--color-ink)' }}
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
        </button>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <nav
          id="mobile-menu"
          aria-label="Mobile"
          className="border-t md:hidden"
          style={{
            borderColor: 'var(--color-line)',
            backgroundColor: 'var(--color-surface)',
            padding: '0.75rem 1rem 1rem',
          }}
        >
          <ul className="flex flex-col gap-0.5">
            {NAV_LINKS.map((link) => (
              <li key={link.label}>
                <Link
                  to={link.to}
                  className="flex min-h-11 items-center rounded-[var(--radius-sm)] px-3 text-base font-medium transition-colors"
                  style={{ color: 'var(--color-ink)' }}
                  onClick={closeMenu}
                  onMouseEnter={(e) =>
                    ((e.currentTarget as HTMLAnchorElement).style.backgroundColor =
                      'var(--color-surface-hover)')
                  }
                  onMouseLeave={(e) =>
                    ((e.currentTarget as HTMLAnchorElement).style.backgroundColor = 'transparent')
                  }
                >
                  {link.label}
                </Link>
              </li>
            ))}
            {user?.role === 'CUSTOMER' && (
              <li>
                <Link
                  to="/dashboard"
                  className="flex min-h-11 items-center rounded-[var(--radius-sm)] px-3 text-base font-medium"
                  style={{ color: 'var(--color-ink)' }}
                  onClick={closeMenu}
                >
                  Dashboard
                </Link>
              </li>
            )}
            {activeWorkspace === 'caterer' && user?.role === 'CATERER' && (
              <li>
                <Link
                  to="/dashboard"
                  className="flex min-h-11 items-center rounded-[var(--radius-sm)] px-3 text-base font-medium"
                  style={{ color: 'var(--color-ink)' }}
                  onClick={closeMenu}
                >
                  Business
                </Link>
              </li>
            )}
            {(activeWorkspace === 'customer' || user?.role === 'CUSTOMER') &&
              (user?.role === 'CUSTOMER' || user?.role === 'CATERER') && (
                <li>
                  <Link
                    to="/events"
                    className="flex min-h-11 items-center rounded-[var(--radius-sm)] px-3 text-base font-medium"
                    style={{ color: 'var(--color-ink)' }}
                    onClick={closeMenu}
                  >
                    My Events
                  </Link>
                </li>
              )}
            {user && (user.role === 'CUSTOMER' || user.role === 'CATERER') && (
              <>
                <li>
                  <Link
                    to="/enquiries"
                    className="flex min-h-11 items-center rounded-[var(--radius-sm)] px-3 text-base font-medium"
                    style={{ color: 'var(--color-ink)' }}
                    onClick={closeMenu}
                  >
                    Enquiries
                  </Link>
                </li>
                <li>
                  <Link
                    to="/agreements"
                    className="flex min-h-11 items-center rounded-[var(--radius-sm)] px-3 text-base font-medium"
                    style={{ color: 'var(--color-ink)' }}
                    onClick={closeMenu}
                  >
                    Agreements
                  </Link>
                </li>
              </>
            )}
            {user?.role === 'ADMIN' && (
              <>
                <li>
                  <Link
                    to="/dashboard"
                    className="flex min-h-11 items-center rounded-[var(--radius-sm)] px-3 text-base font-medium"
                    style={{ color: 'var(--color-ink)' }}
                    onClick={closeMenu}
                  >
                    Dashboard
                  </Link>
                </li>
                <li>
                  <Link
                    to="/admin"
                    className="flex min-h-11 items-center rounded-[var(--radius-sm)] px-3 text-base font-medium"
                    style={{ color: 'var(--color-ink)' }}
                    onClick={closeMenu}
                  >
                    Moderation
                  </Link>
                </li>
              </>
            )}
          </ul>

          <div
            className="mt-3 border-t pt-3"
            style={{ borderColor: 'var(--color-line)' }}
          >
            {status === 'ready' && user ? (
              <div className="flex flex-col gap-2">
                <span
                  className="truncate px-3 text-sm font-medium"
                  style={{ color: 'var(--color-ink-muted)' }}
                >
                  {stripDemo(user.fullName)}
                </span>
                <WorkspaceSwitcher className="w-full" />
                <button
                  type="button"
                  onClick={() => {
                    closeMenu();
                    void signOut();
                  }}
                  className="flex min-h-11 items-center justify-center rounded-[var(--radius-sm)] border px-3 text-base font-semibold transition-colors"
                  style={{
                    borderColor: 'var(--color-line)',
                    color: 'var(--color-ink)',
                  }}
                >
                  Sign out
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <Link
                  to="/signin"
                  className="flex min-h-11 items-center rounded-[var(--radius-sm)] px-3 text-base font-semibold"
                  style={{ color: 'var(--color-ink)' }}
                  onClick={closeMenu}
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="flex min-h-11 items-center justify-center rounded-[var(--radius-sm)] px-3 text-base font-semibold"
                  style={{
                    backgroundColor: 'var(--color-primary)',
                    color: 'var(--color-canvas)',
                  }}
                  onClick={closeMenu}
                >
                  Get Started
                </Link>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
