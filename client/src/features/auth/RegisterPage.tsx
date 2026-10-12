import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import { CITIES, registerSchema } from '@caterconnect/shared';

import { buttonClasses } from '../../components/ui/buttonStyles';
import { ApiError } from '../../lib/api';
import { safeRedirectTarget, useAuth } from '../../lib/auth';
import type { RegisterFormValues } from '../../lib/auth';

const inputClasses =
  'h-11 w-full rounded-[var(--radius-sm)] border border-line bg-surface px-3.5 text-[15px] text-ink transition-colors placeholder:text-ink-muted/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25 aria-[invalid=true]:border-danger';
const labelClasses = 'mb-1.5 block text-sm font-medium text-ink';
const fieldErrorClasses = 'mt-1.5 text-sm text-danger';

const ROLE_OPTIONS = [
  {
    value: 'CUSTOMER' as const,
    title: 'Planning an event',
    description: 'Find and book caterers for weddings, parties, and more.',
  },
  {
    value: 'CATERER' as const,
    title: 'Running a catering business',
    description: 'Receive enquiries and manage quotations from customers.',
  },
];

const EMPTY_FORM: RegisterFormValues = {
  role: 'CUSTOMER',
  fullName: '',
  email: '',
  password: '',
  phone: '',
  businessName: '',
  baseCity: undefined,
};

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState<RegisterFormValues>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function update<K extends keyof RegisterFormValues>(key: K, value: RegisterFormValues[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const parsed = registerSchema.safeParse({
      ...form,
      phone: form.phone || undefined,
      businessName: form.businessName || undefined,
    });
    if (!parsed.success) {
      setFieldErrors(parsed.error.flatten().fieldErrors as Record<string, string[]>);
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    try {
      await register({
        ...parsed.data,
        phone: parsed.data.phone || undefined,
        businessName: parsed.data.businessName || undefined,
      });
      navigate(safeRedirectTarget((location.state as { from?: unknown } | null)?.from));
    } catch (error) {
      setFormError(
        error instanceof ApiError ? error.message : 'Unable to create your account right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  const errorFor = (field: string) => fieldErrors[field]?.[0];

  function renderFieldError(field: string, id: string) {
    const message = errorFor(field);
    if (!message) return null;
    return (
      <p id={id} className={fieldErrorClasses} role="alert">
        {message}
      </p>
    );
  }

  return (
    <div className="container-app flex flex-1 items-center justify-center py-16">
      <div className="w-full max-w-xl">
        <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-6 shadow-card sm:p-8">
          <p className="eyebrow">Create your account</p>
          <h1 className="heading-display mt-2 text-2xl sm:text-3xl">Join CaterConnect</h1>

          <form className="mt-6 flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
            <fieldset>
              <legend className={labelClasses}>I am joining as</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {ROLE_OPTIONS.map((option) => {
                  const selected = form.role === option.value;
                  return (
                    <label
                      key={option.value}
                      className={`cursor-pointer rounded-[var(--radius-md)] border p-4 transition-colors ${
                        selected
                          ? 'border-primary bg-primary-50 ring-1 ring-primary'
                          : 'border-line hover:border-line-strong'
                      }`}
                    >
                      <input
                        type="radio"
                        name="role"
                        value={option.value}
                        checked={selected}
                        onChange={() => update('role', option.value)}
                        className="sr-only"
                      />
                      <span className="block text-sm font-semibold text-ink">{option.title}</span>
                      <span className="mt-1 block text-xs leading-relaxed text-ink-muted">
                        {option.description}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div>
              <label htmlFor="register-fullName" className={labelClasses}>
                Full name
              </label>
              <input
                id="register-fullName"
                type="text"
                autoComplete="name"
                value={form.fullName}
                onChange={(event) => update('fullName', event.target.value)}
                aria-invalid={errorFor('fullName') ? true : undefined}
                aria-describedby={errorFor('fullName') ? 'register-fullName-error' : undefined}
                className={inputClasses}
                placeholder={form.role === 'CATERER' ? 'e.g. Priya Nair' : 'e.g. Rohan Gupta'}
              />
              {renderFieldError('fullName', 'register-fullName-error')}
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="register-email" className={labelClasses}>
                  Email address
                </label>
                <input
                  id="register-email"
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={(event) => update('email', event.target.value)}
                  aria-invalid={errorFor('email') ? true : undefined}
                  aria-describedby={errorFor('email') ? 'register-email-error' : undefined}
                  className={inputClasses}
                  placeholder="you@example.com"
                />
                {renderFieldError('email', 'register-email-error')}
              </div>

              <div>
                <label htmlFor="register-phone" className={labelClasses}>
                  Phone <span className="font-normal text-ink-muted">(optional)</span>
                </label>
                <input
                  id="register-phone"
                  type="tel"
                  autoComplete="tel"
                  value={form.phone}
                  onChange={(event) => update('phone', event.target.value)}
                  aria-invalid={errorFor('phone') ? true : undefined}
                  aria-describedby={errorFor('phone') ? 'register-phone-error' : undefined}
                  className={inputClasses}
                  placeholder="+91 98765 43210"
                />
                {renderFieldError('phone', 'register-phone-error')}
              </div>
            </div>

            <div>
              <label htmlFor="register-password" className={labelClasses}>
                Password
              </label>
              <input
                id="register-password"
                type="password"
                autoComplete="new-password"
                value={form.password}
                onChange={(event) => update('password', event.target.value)}
                aria-invalid={errorFor('password') ? true : undefined}
                aria-describedby={errorFor('password') ? 'register-password-hint' : undefined}
                className={inputClasses}
              />
              {errorFor('password') ? (
                renderFieldError('password', 'register-password-hint')
              ) : (
                <p id="register-password-hint" className="mt-1.5 text-sm text-ink-muted">
                  At least 8 characters, with at least one letter and one number.
                </p>
              )}
            </div>

            {form.role === 'CATERER' && (
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="register-businessName" className={labelClasses}>
                    Business name
                  </label>
                  <input
                    id="register-businessName"
                    type="text"
                    autoComplete="organization"
                    value={form.businessName}
                    onChange={(event) => update('businessName', event.target.value)}
                    aria-invalid={errorFor('businessName') ? true : undefined}
                    aria-describedby={
                      errorFor('businessName') ? 'register-businessName-error' : undefined
                    }
                    className={inputClasses}
                    placeholder="e.g. Sharma Caterers"
                  />
                  {renderFieldError('businessName', 'register-businessName-error')}
                </div>

                <div>
                  <label htmlFor="register-baseCity" className={labelClasses}>
                    Base city
                  </label>
                  <select
                    id="register-baseCity"
                    value={form.baseCity ?? ''}
                    onChange={(event) => update('baseCity', event.target.value || undefined)}
                    aria-invalid={errorFor('baseCity') ? true : undefined}
                    aria-describedby={errorFor('baseCity') ? 'register-baseCity-error' : undefined}
                    className={inputClasses}
                  >
                    <option value="">Select your city</option>
                    {CITIES.map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
                  {renderFieldError('baseCity', 'register-baseCity-error')}
                </div>
              </div>
            )}

            {formError && (
              <div
                role="alert"
                className="rounded-[var(--radius-sm)] border border-danger/30 bg-danger-50 px-3.5 py-2.5 text-sm text-danger"
              >
                {formError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className={`${buttonClasses('primary', 'md')} w-full justify-center`}
            >
              {submitting ? 'Creating account…' : 'Create account'}
            </button>
          </form>
        </div>

        <p className="mt-5 text-center text-sm text-ink-muted">
          Already have an account?{' '}
          <Link to="/signin" className="font-semibold text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
