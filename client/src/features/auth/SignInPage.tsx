import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import { loginSchema } from '@caterconnect/shared';

import { buttonClasses } from '../../components/ui/buttonStyles';
import { ApiError } from '../../lib/api';
import { safeRedirectTarget, useAuth } from '../../lib/auth';

const DEMO_ACCOUNTS = [
  {
    role: 'Customer',
    email: 'customer@demo.caterconnect.test',
    password: 'Customer@1234',
  },
  {
    role: 'Annapurna Bhavan',
    email: 'annapurna-bhavan@demo.caterconnect.test',
    password: 'Caterer@1234',
  },
  {
    role: 'Spice Route',
    email: 'spice-route@demo.caterconnect.test',
    password: 'Caterer@1234',
  },
  {
    role: 'Admin',
    email: 'admin@demo.caterconnect.test',
    password: 'Admin@1234',
  },
] as const;

/* Dark-theme form field classes */
const inputClasses =
  'input-base aria-[invalid=true]:border-[var(--color-danger)]';
const labelClasses = 'mb-1.5 block text-sm font-medium' as const;
const fieldErrorClasses = 'mt-1.5 text-sm' as const;

export function SignInPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showDemoAccounts, setShowDemoAccounts] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<'email' | 'password', string[]>>>(
    {}
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setFieldErrors(
        parsed.error.flatten().fieldErrors as Partial<Record<'email' | 'password', string[]>>
      );
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    try {
      await signIn(parsed.data.email, parsed.data.password);
      navigate(safeRedirectTarget((location.state as { from?: unknown } | null)?.from));
    } catch (error) {
      setFormError(
        error instanceof ApiError
          ? error.message
          : 'Unable to sign in right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="flex flex-1 items-center justify-center py-16 px-4"
      style={{ backgroundColor: 'var(--color-bg)' }}
    >
      <div className="w-full max-w-md">
        {/* Card */}
        <div
          className="rounded-[var(--radius-lg)] p-6 sm:p-8"
          style={{
            backgroundColor: 'var(--color-surface-raised)',
            border: '1px solid var(--color-line)',
            boxShadow: 'var(--shadow-pop)',
          }}
        >
          <p className="eyebrow">Welcome back</p>
          <h1
            className="mt-3 font-display text-2xl font-semibold sm:text-3xl"
            style={{ color: 'var(--color-ink)' }}
          >
            Sign in to CaterConnect
          </h1>
          <p className="mt-2 text-sm" style={{ color: 'var(--color-ink-muted)' }}>
            Plan your next event or manage your catering business.
          </p>

          {/* Champagne gold accent line */}
          <span
            className="mt-5 block h-px w-10 rounded"
            style={{
              background: 'linear-gradient(90deg, var(--color-primary), transparent)',
            }}
          />

          {formError && (
            <div
              role="alert"
              className="mt-5 rounded-[var(--radius-sm)] px-3.5 py-2.5 text-sm"
              style={{
                border: '1px solid rgba(224, 82, 82, 0.3)',
                backgroundColor: 'var(--color-danger-50)',
                color: 'var(--color-danger)',
              }}
            >
              {formError}
            </div>
          )}

          <form className="mt-6 flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
            <div>
              <label
                htmlFor="signin-email"
                className={labelClasses}
                style={{ color: 'var(--color-ink)' }}
              >
                Email address
              </label>
              <input
                id="signin-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={fieldErrors.email ? true : undefined}
                aria-describedby={fieldErrors.email ? 'signin-email-error' : undefined}
                className={inputClasses}
                placeholder="you@example.com"
              />
              {fieldErrors.email && (
                <p
                  id="signin-email-error"
                  className={fieldErrorClasses}
                  style={{ color: 'var(--color-danger)' }}
                >
                  {fieldErrors.email[0]}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="signin-password"
                className={labelClasses}
                style={{ color: 'var(--color-ink)' }}
              >
                Password
              </label>
              <input
                id="signin-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={fieldErrors.password ? true : undefined}
                aria-describedby={fieldErrors.password ? 'signin-password-error' : undefined}
                className={inputClasses}
              />
              {fieldErrors.password && (
                <p
                  id="signin-password-error"
                  className={fieldErrorClasses}
                  style={{ color: 'var(--color-danger)' }}
                >
                  {fieldErrors.password[0]}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={`${buttonClasses('primary', 'md')} mt-1 w-full justify-center`}
            >
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          {import.meta.env.DEV && (
            <div
              className="mt-6 rounded-[var(--radius-md)] p-3 text-xs"
              style={{
                backgroundColor: 'var(--color-surface)',
                border: '1px solid var(--color-warning)',
                color: 'var(--color-ink-muted)',
              }}
            >
              <button
                type="button"
                onClick={() => setShowDemoAccounts((open) => !open)}
                className="flex w-full items-center justify-between font-medium transition-colors cursor-pointer"
                style={{ color: 'var(--color-warning)' }}
                aria-expanded={showDemoAccounts}
              >
                <span>Demo Accounts (Development Only)</span>
                <ChevronDown
                  size={15}
                  className={`transition-transform duration-200 ${
                    showDemoAccounts ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {showDemoAccounts && (
                <div className="mt-3 overflow-hidden rounded-[var(--radius-sm)] border border-[var(--color-line)]">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr
                        style={{
                          backgroundColor: 'var(--color-surface-raised)',
                          borderBottom: '1px solid var(--color-line)',
                          color: 'var(--color-ink)',
                        }}
                      >
                        <th className="px-2.5 py-1.5 font-semibold">Account</th>
                        <th className="px-2.5 py-1.5 font-semibold">Email</th>
                        <th className="px-2.5 py-1.5 font-semibold">Password</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-line)]">
                      {DEMO_ACCOUNTS.map((acc) => (
                        <tr
                          key={acc.email}
                          onClick={() => {
                            setEmail(acc.email);
                            setPassword(acc.password);
                            setFieldErrors({});
                            setFormError(null);
                          }}
                          className="cursor-pointer transition-colors"
                          style={{ color: 'var(--color-ink-muted)' }}
                          onMouseEnter={(e) => {
                            (e.currentTarget as HTMLTableRowElement).style.backgroundColor =
                              'var(--color-surface-hover)';
                            (e.currentTarget as HTMLTableRowElement).style.color =
                              'var(--color-ink)';
                          }}
                          onMouseLeave={(e) => {
                            (e.currentTarget as HTMLTableRowElement).style.backgroundColor =
                              'transparent';
                            (e.currentTarget as HTMLTableRowElement).style.color =
                              'var(--color-ink-muted)';
                          }}
                          title="Click to fill credentials"
                        >
                          <td
                            className="px-2.5 py-2 font-medium"
                            style={{ color: 'var(--color-primary)' }}
                          >
                            {acc.role}
                          </td>
                          <td className="px-2.5 py-2 font-mono text-[11px] truncate max-w-[130px]">
                            {acc.email}
                          </td>
                          <td className="px-2.5 py-2 font-mono text-[11px]">
                            {acc.password}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div
                    className="p-1.5 text-center text-[10px]"
                    style={{
                      backgroundColor: 'var(--color-surface-raised)',
                      borderTop: '1px solid var(--color-line)',
                      color: 'var(--color-ink-faint)',
                    }}
                  >
                    Click any row to auto-fill credentials
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <p className="mt-6 text-center text-sm" style={{ color: 'var(--color-ink-muted)' }}>
          New to CaterConnect?{' '}
          <Link
            to="/register"
            className="font-semibold transition-colors"
            style={{ color: 'var(--color-primary)' }}
          >
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
