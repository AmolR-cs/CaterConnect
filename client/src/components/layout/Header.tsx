import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { BrandMark } from './BrandMark';
import { useAuth } from '../../lib/auth';

const NAV_LINKS = [
  { to: '/discover', label: 'Discover Caterers' },
  { to: '/#how-it-works', label: 'How It Works' },
  { to: '/register', label: 'For Caterers' },
];

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, status, signOut } = useAuth();

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur-sm">
      <div className="container-app flex h-16 items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5" aria-label="CaterConnect home">
          <BrandMark />
          <span className="font-display text-lg font-semibold tracking-tight">
            Cater<span className="text-primary">Connect</span>
          </span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-7 md:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.label}
              to={link.to}
              className="text-sm font-medium text-ink-muted transition-colors hover:text-primary"
            >
              {link.label}
            </Link>
          ))}
          {user && (
            <Link
              to="/dashboard"
              className="text-sm font-medium text-ink-muted transition-colors hover:text-primary"
            >
              Dashboard
            </Link>
          )}
          {user?.role === 'CUSTOMER' && (
            <Link
              to="/events"
              className="text-sm font-medium text-ink-muted transition-colors hover:text-primary"
            >
              My Events
            </Link>
          )}
          {user && (user.role === 'CUSTOMER' || user.role === 'CATERER') && (
            <>
              <Link
                to="/enquiries"
                className="text-sm font-medium text-ink-muted transition-colors hover:text-primary"
              >
                Enquiries
              </Link>
              <Link
                to="/agreements"
                className="text-sm font-medium text-ink-muted transition-colors hover:text-primary"
              >
                Agreements
              </Link>
            </>
          )}
          {user?.role === 'ADMIN' && (
            <Link
              to="/admin"
              className="text-sm font-medium text-ink-muted transition-colors hover:text-primary"
            >
              Moderation
            </Link>
          )}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {status === 'ready' && user ? (
            <>
              <span className="max-w-[180px] truncate text-sm font-medium text-ink-muted" title={user.email}>
                {user.fullName}
              </span>
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex h-10 items-center rounded-[var(--radius-sm)] border border-line px-4 text-sm font-semibold text-ink transition-colors hover:border-line-strong hover:bg-canvas"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link to="/signin" className="text-sm font-semibold text-ink transition-colors hover:text-primary">
                Sign In
              </Link>
              <Link
                to="/register"
                className="inline-flex h-10 items-center rounded-[var(--radius-sm)] bg-primary px-4 text-sm font-semibold text-white shadow-soft transition-colors hover:bg-primary-hover"
              >
                Get Started
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-sm)] text-ink md:hidden"
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
        </button>
      </div>

      {menuOpen && (
        <nav
          id="mobile-menu"
          aria-label="Mobile"
          className="border-t border-line bg-surface px-4 py-4 md:hidden"
        >
          <ul className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <li key={link.label}>
                <Link
                  to={link.to}
                  className="flex min-h-11 items-center rounded-[var(--radius-sm)] px-3 text-base font-medium text-ink hover:bg-primary-50"
                  onClick={closeMenu}
                >
                  {link.label}
                </Link>
              </li>
            ))}
            {user && (
              <li>
                <Link
                  to="/dashboard"
                  className="flex min-h-11 items-center rounded-[var(--radius-sm)] px-3 text-base font-medium text-ink hover:bg-primary-50"
                  onClick={closeMenu}
                >
                  Dashboard
                </Link>
              </li>
            )}
            {user?.role === 'CUSTOMER' && (
              <li>
                <Link
                  to="/events"
                  className="flex min-h-11 items-center rounded-[var(--radius-sm)] px-3 text-base font-medium text-ink hover:bg-primary-50"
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
                    className="flex min-h-11 items-center rounded-[var(--radius-sm)] px-3 text-base font-medium text-ink hover:bg-primary-50"
                    onClick={closeMenu}
                  >
                    Enquiries
                  </Link>
                </li>
                <li>
                  <Link
                    to="/agreements"
                    className="flex min-h-11 items-center rounded-[var(--radius-sm)] px-3 text-base font-medium text-ink hover:bg-primary-50"
                    onClick={closeMenu}
                  >
                    Agreements
                  </Link>
                </li>
              </>
            )}
            {user?.role === 'ADMIN' && (
              <li>
                <Link
                  to="/admin"
                  className="flex min-h-11 items-center rounded-[var(--radius-sm)] px-3 text-base font-medium text-ink hover:bg-primary-50"
                  onClick={closeMenu}
                >
                  Moderation
                </Link>
              </li>
            )}
          </ul>

          <div className="mt-3 border-t border-line pt-3">
            {status === 'ready' && user ? (
              <div className="flex flex-col gap-2">
                <span className="truncate px-3 text-sm font-medium text-ink-muted">{user.fullName}</span>
                <button
                  type="button"
                  onClick={() => {
                    closeMenu();
                    void signOut();
                  }}
                  className="flex min-h-11 items-center rounded-[var(--radius-sm)] border border-line px-3 text-base font-semibold text-ink hover:bg-canvas"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <Link
                  to="/signin"
                  className="flex min-h-11 items-center rounded-[var(--radius-sm)] px-3 text-base font-semibold text-ink hover:bg-primary-50"
                  onClick={closeMenu}
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="flex min-h-11 items-center justify-center rounded-[var(--radius-sm)] bg-primary px-3 text-base font-semibold text-white"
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
