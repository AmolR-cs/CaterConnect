import {
  Award,
  CalendarCheck,
  ChefHat,
  MapPin,
  MessageSquare,
  Search,
  Sparkles,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';

import { CITIES, EVENT_TYPES } from '@caterconnect/shared';

import { buttonClasses } from '../../components/ui/buttonStyles';
import { CatererCard } from '../discovery/CatererCard';
import { fetchCaterers } from '../discovery/api';
import type { CatererSummary } from '../discovery/api';

const HOW_IT_WORKS_STEPS = [
  {
    icon: <Search size={24} strokeWidth={1.5} aria-hidden />,
    step: '01',
    title: 'Describe your event',
    body: 'Tell us the occasion, city, cuisine preferences, guest count, and budget. No account needed to start.',
  },
  {
    icon: <Sparkles size={24} strokeWidth={1.5} aria-hidden />,
    step: '02',
    title: 'Get matched caterers',
    body: 'Our recommendation engine ranks approved caterers against your exact requirements — budget, location, capacity, and cuisine.',
  },
  {
    icon: <MessageSquare size={24} strokeWidth={1.5} aria-hidden />,
    step: '03',
    title: 'Enquire with confidence',
    body: 'Reach out directly. Caterers confirm final pricing for your menu, date, and headcount. Negotiate and finalise your agreement.',
  },
];

const WHY_CATERCONNECT = [
  {
    icon: <Award size={20} strokeWidth={1.5} aria-hidden />,
    title: 'Verified listings only',
    body: 'Every caterer profile is reviewed and approved before appearing — no unvetted listings.',
  },
  {
    icon: <Sparkles size={20} strokeWidth={1.5} aria-hidden />,
    title: 'Intelligent matching',
    body: 'Scores are calculated server-side using your actual event requirements, not generic popularity.',
  },
  {
    icon: <Users size={20} strokeWidth={1.5} aria-hidden />,
    title: 'Side-by-side comparison',
    body: 'Compare up to four caterers on capacity, pricing, cuisine, and service areas in one view.',
  },
  {
    icon: <CalendarCheck size={20} strokeWidth={1.5} aria-hidden />,
    title: 'End-to-end workflow',
    body: 'From enquiry to agreement, manage the complete booking process in one place.',
  },
];

export function LandingPage() {
  const location = useLocation();
  const [featured, setFeatured] = useState<CatererSummary[] | null>(null);

  useEffect(() => {
    if (location.hash !== '#how-it-works') return;
    document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' });
  }, [location]);

  // Featured caterers — real API data; silently omitted when unavailable.
  useEffect(() => {
    const controller = new AbortController();
    fetchCaterers({ pageSize: 3 }, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setFeatured(result.items);
      })
      .catch(() => {
        // Leave featured as null — section simply not rendered.
      });
    return () => controller.abort();
  }, []);

  return (
    <main>
      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <section
        className="relative overflow-hidden"
        style={{ backgroundColor: 'var(--color-canvas)' }}
      >
        {/* Background texture / gradient */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 80% 60% at 60% 40%, rgba(214,173,101,0.07) 0%, transparent 70%), ' +
              'radial-gradient(ellipse 50% 50% at 10% 80%, rgba(91,155,213,0.05) 0%, transparent 60%)',
          }}
        />

        <div className="container-app relative grid items-center gap-12 py-20 sm:py-28 lg:grid-cols-[1.1fr_0.9fr]">
          {/* Copy */}
          <div>
            <p className="eyebrow">Intelligent catering discovery</p>
            <h1
              className="mt-4 font-display text-5xl font-semibold leading-[1.08] tracking-tight sm:text-6xl"
              style={{ color: 'var(--color-ink)' }}
            >
              Find the Perfect{' '}
              <span
                className="inline"
                style={{
                  background: 'linear-gradient(135deg, var(--color-primary), var(--color-accent))',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  backgroundClip: 'text',
                }}
              >
                Caterer
              </span>{' '}
              for Every Occasion.
            </h1>
            <p
              className="mt-6 max-w-xl text-lg leading-relaxed"
              style={{ color: 'var(--color-ink-muted)' }}
            >
              Discover catering services matched to your event, guest count, cuisine, location, and
              budget — all in one intelligent platform.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/events/new" className={buttonClasses('primary', 'lg')}>
                <ChefHat size={18} aria-hidden />
                Find My Caterer
              </Link>
              <Link to="/discover" className={buttonClasses('secondary', 'lg')}>
                Browse Caterers
              </Link>
            </div>
            <p className="mt-5 text-sm" style={{ color: 'var(--color-ink-faint)' }}>
              Every listing reviewed and approved before it appears.
            </p>
          </div>

          {/* Decorative hero visual — no fabricated data */}
          <div
            aria-hidden
            className="relative hidden min-h-[400px] items-center justify-center rounded-[var(--radius-lg)] lg:flex"
            style={{
              background:
                'linear-gradient(135deg, var(--color-surface) 0%, var(--color-surface-raised) 100%)',
              border: '1px solid var(--color-line)',
              boxShadow: 'var(--shadow-pop)',
            }}
          >
            {/* Central icon */}
            <div
              className="flex h-32 w-32 items-center justify-center rounded-full"
              style={{
                background:
                  'linear-gradient(135deg, rgba(214,173,101,0.15), rgba(214,173,101,0.05))',
                border: '1px solid rgba(214,173,101,0.3)',
                boxShadow: 'var(--shadow-gold)',
              }}
            >
              <ChefHat size={56} strokeWidth={1.25} style={{ color: 'var(--color-primary)' }} />
            </div>

            {/* Floating chips */}
            <FloatingChip icon={<MapPin size={15} />} label="Your city" top="12%" left="8%" />
            <FloatingChip icon={<Users size={15} />} label="Guest count" top="30%" right="6%" />
            <FloatingChip
              icon={<UtensilsCrossed size={15} />}
              label="Cuisine match"
              bottom="22%"
              left="6%"
            />
            <FloatingChip
              icon={<Sparkles size={15} />}
              label="Smart ranking"
              bottom="10%"
              right="10%"
            />
          </div>
        </div>
      </section>

      {/* ── Featured caterers ────────────────────────────────────────── */}
      {featured && featured.length > 0 && (
        <section
          className="py-16 sm:py-20"
          style={{ backgroundColor: 'var(--color-bg)' }}
          aria-labelledby="featured-heading"
        >
          <div className="container-app">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="eyebrow">On the platform</p>
                <h2
                  id="featured-heading"
                  className="mt-3 font-display text-3xl font-semibold sm:text-4xl"
                  style={{ color: 'var(--color-ink)' }}
                >
                  Caterers ready for your event
                </h2>
              </div>
              <Link
                to="/discover"
                className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold transition-colors"
                style={{ color: 'var(--color-primary)' }}
              >
                Browse all caterers →
              </Link>
            </div>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((caterer) => (
                <CatererCard key={caterer.id} caterer={caterer} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── How it works ─────────────────────────────────────────────── */}
      <section
        id="how-it-works"
        className="scroll-mt-20 py-20 sm:py-28"
        style={{ backgroundColor: 'var(--color-canvas)' }}
      >
        <div className="container-app">
          <div className="max-w-2xl">
            <p className="eyebrow">How it works</p>
            <h2
              className="mt-3 font-display text-3xl font-semibold sm:text-4xl"
              style={{ color: 'var(--color-ink)' }}
            >
              From planning to booking in three steps
            </h2>
            <p className="mt-4 text-lg leading-relaxed" style={{ color: 'var(--color-ink-muted)' }}>
              CaterConnect guides you from event details to finalised agreement — no spreadsheets or
              cold calls required.
            </p>
          </div>

          <ol className="mt-12 grid gap-6 md:grid-cols-3">
            {HOW_IT_WORKS_STEPS.map((step) => (
              <li
                key={step.step}
                className="relative flex flex-col gap-4 rounded-[var(--radius-lg)] p-6 transition-all"
                style={{
                  backgroundColor: 'var(--color-surface-raised)',
                  border: '1px solid var(--color-line)',
                }}
              >
                {/* Step number */}
                <span
                  className="absolute right-6 top-5 font-display text-5xl font-semibold leading-none select-none"
                  style={{ color: 'rgba(214,173,101,0.08)' }}
                  aria-hidden
                >
                  {step.step}
                </span>
                {/* Icon */}
                <span
                  className="flex h-12 w-12 items-center justify-center rounded-[var(--radius-md)]"
                  style={{
                    backgroundColor: 'rgba(214,173,101,0.12)',
                    color: 'var(--color-primary)',
                  }}
                >
                  {step.icon}
                </span>
                <div>
                  <h3
                    className="font-display text-lg font-semibold"
                    style={{ color: 'var(--color-ink)' }}
                  >
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--color-ink-muted)' }}>
                    {step.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-10">
            <Link to="/events/new" className={buttonClasses('primary', 'lg')}>
              <CalendarCheck size={18} aria-hidden />
              Start planning your event
            </Link>
          </div>
        </div>
      </section>

      {/* ── Why CaterConnect ─────────────────────────────────────────── */}
      <section className="py-20" style={{ backgroundColor: 'var(--color-bg)' }}>
        <div className="container-app">
          <div className="max-w-2xl">
            <p className="eyebrow">Why CaterConnect</p>
            <h2
              className="mt-3 font-display text-3xl font-semibold sm:text-4xl"
              style={{ color: 'var(--color-ink)' }}
            >
              Built for how event planning actually works
            </h2>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2">
            {WHY_CATERCONNECT.map((item) => (
              <div
                key={item.title}
                className="flex gap-4 rounded-[var(--radius-lg)] p-5"
                style={{
                  backgroundColor: 'var(--color-surface-raised)',
                  border: '1px solid var(--color-line)',
                }}
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)]"
                  style={{
                    backgroundColor: 'rgba(214,173,101,0.10)',
                    color: 'var(--color-primary)',
                  }}
                >
                  {item.icon}
                </span>
                <div>
                  <h3 className="font-semibold" style={{ color: 'var(--color-ink)' }}>
                    {item.title}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--color-ink-muted)' }}>
                    {item.body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Browse by city / occasion ─────────────────────────────────── */}
      <section
        className="py-16 sm:py-20"
        style={{ backgroundColor: 'var(--color-canvas)' }}
        aria-labelledby="browse-heading"
      >
        <div className="container-app">
          <p className="eyebrow">Browse by</p>
          <h2
            id="browse-heading"
            className="mt-3 font-display text-3xl font-semibold sm:text-4xl"
            style={{ color: 'var(--color-ink)' }}
          >
            Cities and occasions we list
          </h2>

          <h3
            className="mt-10 text-xs font-semibold uppercase tracking-widest"
            style={{ color: 'var(--color-ink-muted)' }}
          >
            City
          </h3>
          <ul className="mt-3 flex flex-wrap gap-2.5">
            {CITIES.map((city) => (
              <li key={city}>
                <Link
                  to={`/discover?city=${encodeURIComponent(city)}`}
                  className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium transition-all"
                  style={{
                    border: '1px solid var(--color-line)',
                    color: 'var(--color-ink-muted)',
                    backgroundColor: 'var(--color-surface-raised)',
                  }}
                  onMouseEnter={(e) => {
                    const el = e.currentTarget as HTMLAnchorElement;
                    el.style.borderColor = 'var(--color-primary)';
                    el.style.color = 'var(--color-primary)';
                    el.style.backgroundColor = 'rgba(214,173,101,0.08)';
                  }}
                  onMouseLeave={(e) => {
                    const el = e.currentTarget as HTMLAnchorElement;
                    el.style.borderColor = 'var(--color-line)';
                    el.style.color = 'var(--color-ink-muted)';
                    el.style.backgroundColor = 'var(--color-surface-raised)';
                  }}
                >
                  {city}
                </Link>
              </li>
            ))}
          </ul>

          <h3
            className="mt-8 text-xs font-semibold uppercase tracking-widest"
            style={{ color: 'var(--color-ink-muted)' }}
          >
            Occasion
          </h3>
          <ul className="mt-3 flex flex-wrap gap-2.5">
            {EVENT_TYPES.map((eventType) => (
              <li key={eventType}>
                <Link
                  to={`/discover?eventType=${encodeURIComponent(eventType)}`}
                  className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium transition-all"
                  style={{
                    border: '1px solid var(--color-line)',
                    color: 'var(--color-ink-muted)',
                    backgroundColor: 'var(--color-surface-raised)',
                  }}
                  onMouseEnter={(e) => {
                    const el = e.currentTarget as HTMLAnchorElement;
                    el.style.borderColor = 'var(--color-primary)';
                    el.style.color = 'var(--color-primary)';
                    el.style.backgroundColor = 'rgba(214,173,101,0.08)';
                  }}
                  onMouseLeave={(e) => {
                    const el = e.currentTarget as HTMLAnchorElement;
                    el.style.borderColor = 'var(--color-line)';
                    el.style.color = 'var(--color-ink-muted)';
                    el.style.backgroundColor = 'var(--color-surface-raised)';
                  }}
                >
                  {eventType}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── For caterers CTA ─────────────────────────────────────────── */}
      <section
        className="py-20"
        style={{
          background:
            'linear-gradient(135deg, var(--color-surface) 0%, var(--color-surface-raised) 100%)',
          borderTop: '1px solid var(--color-line)',
        }}
      >
        <div className="container-app flex flex-col items-start gap-8 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <p className="eyebrow">For catering businesses</p>
            <h2
              className="mt-3 font-display text-3xl font-semibold sm:text-4xl"
              style={{ color: 'var(--color-ink)' }}
            >
              Run a catering business?{' '}
              <span style={{ color: 'var(--color-primary)' }}>Get discovered.</span>
            </h2>
            <p className="mt-4 text-lg leading-relaxed" style={{ color: 'var(--color-ink-muted)' }}>
              Create a caterer account to publish your approved profile — cuisines, packages, service
              areas, and indicative pricing — where customers are already searching.
            </p>
          </div>
          <Link to="/register" className={`${buttonClasses('primary', 'lg')} shrink-0`}>
            Create a caterer account
          </Link>
        </div>
      </section>
    </main>
  );
}

/** Small floating chip used in the hero illustration */
function FloatingChip({
  icon,
  label,
  top,
  bottom,
  left,
  right,
}: {
  icon: React.ReactNode;
  label: string;
  top?: string;
  bottom?: string;
  left?: string;
  right?: string;
}) {
  return (
    <div
      className="absolute flex items-center gap-2 rounded-[var(--radius-md)] px-3.5 py-2.5 text-sm font-medium"
      style={{
        top,
        bottom,
        left,
        right,
        backgroundColor: 'var(--color-surface)',
        border: '1px solid var(--color-line)',
        boxShadow: 'var(--shadow-card)',
        color: 'var(--color-ink)',
      }}
    >
      <span style={{ color: 'var(--color-primary)' }}>{icon}</span>
      {label}
    </div>
  );
}
