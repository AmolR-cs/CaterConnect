import { CalendarCheck, ChefHat, MapPin, Users, UtensilsCrossed } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';

import { CITIES, EVENT_TYPES } from '@caterconnect/shared';

import { buttonClasses } from '../../components/ui/buttonStyles';
import { CatererCard } from '../discovery/CatererCard';
import { fetchCaterers } from '../discovery/api';
import type { CatererSummary } from '../discovery/api';

const HOW_IT_WORKS_STEPS = [
  {
    title: 'Tell us what you are planning',
    body: 'Search by city, occasion, cuisine, and guest count to narrow down caterers that fit your event.',
  },
  {
    title: 'Compare real listings',
    body: 'Review approved profiles with indicative per-plate prices, packages, and service areas — no guesswork.',
  },
  {
    title: 'Enquire with confidence',
    body: 'Sign in and reach out to the caterers that fit. They confirm final pricing for your menu, date, and headcount.',
  },
];

export function LandingPage() {
  const location = useLocation();
  const [featured, setFeatured] = useState<CatererSummary[] | null>(null);

  useEffect(() => {
    if (location.hash !== '#how-it-works') return;
    document.getElementById('how-it-works')?.scrollIntoView();
  }, [location]);

  // The featured section is optional: the page stays complete if the API is
  // unavailable or no caterers are listed yet, so failures are intentionally silent.
  useEffect(() => {
    const controller = new AbortController();
    fetchCaterers({ pageSize: 3 }, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setFeatured(result.items);
      })
      .catch(() => {
        // Leave featured as null — the section is simply not rendered.
      });
    return () => controller.abort();
  }, []);

  return (
    <main>
      {/* Hero */}
      <section className="border-b border-line bg-surface">
        <div className="container-app grid items-center gap-12 py-16 sm:py-20 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <p className="eyebrow">Smart catering discovery</p>
            <h1 className="heading-display mt-3 text-4xl leading-tight sm:text-5xl">
              Find the Perfect Caterer for Every Occasion.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-ink-muted">
              Discover catering services that match your event, guest count, cuisine, location, and
              budget — all in one place.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/events/new" className={buttonClasses('primary', 'lg')}>
                Find My Caterer
              </Link>
              <Link to="/#how-it-works" className={buttonClasses('secondary', 'lg')}>
                Explore How It Works
              </Link>
            </div>
            <p className="mt-5 text-sm text-ink-muted">
              Every listing is reviewed and approved by the CaterConnect team before it appears.
            </p>
          </div>

          {/* Decorative composition — no fabricated data, purely visual. */}
          <div
            aria-hidden
            className="relative hidden min-h-[360px] items-center justify-center rounded-[var(--radius-lg)] bg-gradient-to-br from-primary-50 via-surface to-secondary-50 p-8 shadow-card lg:flex"
          >
            <div className="absolute left-8 top-8 flex items-center gap-2.5 rounded-[var(--radius-md)] border border-line bg-surface px-4 py-3 shadow-soft">
              <MapPin size={18} className="text-primary" />
              <span className="text-sm font-medium text-ink">Your city</span>
            </div>
            <div className="absolute right-8 top-1/3 flex items-center gap-2.5 rounded-[var(--radius-md)] border border-line bg-surface px-4 py-3 shadow-soft">
              <Users size={18} className="text-primary" />
              <span className="text-sm font-medium text-ink">Guest count</span>
            </div>
            <div className="absolute bottom-10 left-1/3 flex items-center gap-2.5 rounded-[var(--radius-md)] border border-line bg-surface px-4 py-3 shadow-soft">
              <UtensilsCrossed size={18} className="text-primary" />
              <span className="text-sm font-medium text-ink">Cuisine</span>
            </div>
            <div className="flex h-28 w-28 items-center justify-center rounded-full bg-primary text-white shadow-pop">
              <ChefHat size={52} strokeWidth={1.5} />
            </div>
          </div>
        </div>
      </section>

      {/* Featured caterers — real API data; hidden entirely when unavailable or empty. */}
      {featured && featured.length > 0 && (
        <section className="container-app py-16" aria-labelledby="featured-heading">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">On the platform</p>
              <h2 id="featured-heading" className="heading-display mt-2 text-2xl sm:text-3xl">
                Caterers ready for your event
              </h2>
            </div>
            <Link
              to="/discover"
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              Browse all caterers →
            </Link>
          </div>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((caterer) => (
              <CatererCard key={caterer.id} caterer={caterer} />
            ))}
          </div>
        </section>
      )}

      {/* How it works */}
      <section id="how-it-works" className="scroll-mt-20 border-y border-line bg-surface py-16">
        <div className="container-app">
          <div className="max-w-2xl">
            <p className="eyebrow">How it works</p>
            <h2 className="heading-display mt-2 text-2xl sm:text-3xl">
              From planning to booking in three steps
            </h2>
          </div>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {HOW_IT_WORKS_STEPS.map((step, index) => (
              <li key={step.title} className="rounded-[var(--radius-lg)] border border-line bg-canvas p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-base font-semibold text-white">
                  {index + 1}
                </span>
                <h3 className="mt-4 font-display text-lg font-semibold text-ink">{step.title}</h3>
                <p className="mt-2 text-sm text-ink-muted">{step.body}</p>
              </li>
            ))}
          </ol>
          <div className="mt-10">
            <Link to="/discover" className={buttonClasses('primary', 'lg')}>
              <CalendarCheck size={18} aria-hidden />
              Start discovering caterers
            </Link>
          </div>
        </div>
      </section>

      {/* Discovery shortcuts from real taxonomy data */}
      <section className="container-app py-16" aria-labelledby="browse-heading">
        <p className="eyebrow">Browse by</p>
        <h2 id="browse-heading" className="heading-display mt-2 text-2xl sm:text-3xl">
          Cities and occasions we list
        </h2>

        <h3 className="mt-8 text-sm font-semibold uppercase tracking-wide text-ink-muted">City</h3>
        <ul className="mt-3 flex flex-wrap gap-2.5">
          {CITIES.map((city) => (
            <li key={city}>
              <Link
                to={`/discover?city=${encodeURIComponent(city)}`}
                className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-4 text-sm font-medium text-ink transition-colors hover:border-primary hover:text-primary"
              >
                Caterers in {city}
              </Link>
            </li>
          ))}
        </ul>

        <h3 className="mt-8 text-sm font-semibold uppercase tracking-wide text-ink-muted">Occasion</h3>
        <ul className="mt-3 flex flex-wrap gap-2.5">
          {EVENT_TYPES.map((eventType) => (
            <li key={eventType}>
              <Link
                to={`/discover?eventType=${encodeURIComponent(eventType)}`}
                className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-4 text-sm font-medium text-ink transition-colors hover:border-primary hover:text-primary"
              >
                {eventType}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* For caterers */}
      <section className="border-t border-line bg-primary-50">
        <div className="container-app flex flex-col items-start gap-6 py-14 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <p className="eyebrow">For caterers</p>
            <h2 className="heading-display mt-2 text-2xl sm:text-3xl">
              Run a catering business? Get discovered.
            </h2>
            <p className="mt-3 text-ink-muted">
              Create a caterer account to publish your approved profile — cuisines, packages,
              service areas, and indicative pricing — where customers are already searching.
            </p>
          </div>
          <Link to="/register" className={buttonClasses('primary', 'lg')}>
            Create a caterer account
          </Link>
        </div>
      </section>
    </main>
  );
}
