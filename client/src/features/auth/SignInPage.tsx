import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import { loginSchema } from '@caterconnect/shared';

import { buttonClasses } from '../../components/ui/buttonStyles';
import { ApiError } from '../../lib/api';
import { safeRedirectTarget, useAuth } from '../../lib/auth';

const inputClasses =
  'h-11 w-full rounded-[var(--radius-sm)] border border-line bg-surface px-3.5 text-[15px] text-ink transition-colors placeholder:text-ink-muted/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25 aria-[invalid=true]:border-danger';
const labelClasses = 'mb-1.5 block text-sm font-medium text-ink';
const fieldErrorClasses = 'mt-1.5 text-sm text-danger';

export function SignInPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<'email' | 'password', string[]>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setFieldErrors(parsed.error.flatten().fieldErrors as Partial<Record<'email' | 'password', string[]>>);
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
    <div className="container-app flex flex-1 items-center justify-center py-16">
      <div className="w-full max-w-md">
        <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-6 shadow-card sm:p-8">
          <p className="eyebrow">Welcome back</p>
          <h1 className="heading-display mt-2 text-2xl sm:text-3xl">Sign in to CaterConnect</h1>
          <p className="mt-2 text-sm text-ink-muted">
            Plan your next event or manage your catering business.
          </p>

          {formError && (
            <div
              role="alert"
              className="mt-5 rounded-[var(--radius-sm)] border border-danger/30 bg-danger-50 px-3.5 py-2.5 text-sm text-danger"
            >
              {formError}
            </div>
          )}

          <form className="mt-6 flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
            <div>
              <label htmlFor="signin-email" className={labelClasses}>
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
              />
              {fieldErrors.email && (
                <p id="signin-email-error" className={fieldErrorClasses}>
                  {fieldErrors.email[0]}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="signin-password" className={labelClasses}>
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
                <p id="signin-password-error" className={fieldErrorClasses}>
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
        </div>

        <p className="mt-5 text-center text-sm text-ink-muted">
          New to CaterConnect?{' '}
          <Link to="/register" className="font-semibold text-primary hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
