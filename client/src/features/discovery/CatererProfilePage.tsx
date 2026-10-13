import { ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import { ApiError } from '../../lib/api';
import { fetchCaterer } from './api';
import type { CatererDetail } from './api';
import {
  AttributeList,
  ProfileCta,
  ProfileFacts,
  ProfileHeader,
  ProfilePackages,
} from './ProfileSections';
import { ProfileError, ProfileLoading, ProfileNotAvailable } from './ProfileStates';

type Outcome =
  | { status: 'loading' }
  | { status: 'error'; error: ApiError | null }
  | { status: 'ready'; caterer: CatererDetail };

export function CatererProfilePage() {
  const { id } = useParams();
  const catererId = Number(id);
  const validId = Number.isInteger(catererId) && catererId >= 1;

  const [outcome, setOutcome] = useState<Outcome>({ status: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!validId) return;
    const controller = new AbortController();
    setOutcome({ status: 'loading' });
    fetchCaterer(catererId, controller.signal)
      .then((caterer) => {
        if (!controller.signal.aborted) setOutcome({ status: 'ready', caterer });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setOutcome({ status: 'error', error: error instanceof ApiError ? error : null });
      });
    return () => controller.abort();
  }, [validId, catererId, reloadKey]);

  if (!validId) {
    return <ProfileNotAvailable />;
  }

  if (outcome.status === 'loading') {
    return <ProfileLoading />;
  }

  if (outcome.status === 'error') {
    return outcome.error?.status === 404 ? (
      <ProfileNotAvailable />
    ) : (
      <ProfileError onRetry={() => setReloadKey((key) => key + 1)} />
    );
  }

  const { caterer } = outcome;

  return (
    <div className="container-app max-w-4xl py-10 sm:py-12">
      <Link
        to="/discover"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
      >
        <ArrowLeft size={16} strokeWidth={1.75} aria-hidden />
        Back to caterers
      </Link>

      <ProfileHeader caterer={caterer} />
      <ProfileFacts caterer={caterer} />

      <section
        aria-labelledby="about-heading"
        className="mt-6 rounded-[var(--radius-lg)] border border-line bg-[var(--color-surface-raised)] p-6 shadow-card sm:p-8"
      >
        <h2 id="about-heading" className="font-display text-xl font-semibold text-ink">
          About
        </h2>
        {caterer.intro ? (
          <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-ink-muted">
            {caterer.intro}
          </p>
        ) : (
          <p className="mt-3 text-[15px] text-ink-muted">
            This caterer hasn't added a description yet.
          </p>
        )}

        <AttributeList label="Service areas" values={caterer.serviceAreas} />
        <AttributeList label="Event types" values={caterer.eventTypes} tone="secondary" />
        <AttributeList label="Meal types" values={caterer.mealTypes} tone="secondary" />
      </section>

      <ProfilePackages packages={caterer.packages} />
      <ProfileCta catererId={caterer.id} businessName={caterer.businessName} />
    </div>
  );
}
