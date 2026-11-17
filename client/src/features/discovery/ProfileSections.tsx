import { CalendarClock, MapPin, Users, UtensilsCrossed } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { Badge } from '../../components/ui/Badge';
import { buttonClasses } from '../../components/ui/buttonStyles';
import { useAuth } from '../../lib/auth';
import { SendEnquiryModal } from '../workflow/SendEnquiryModal';
import type { CatererDetail, CatererPackage } from './api';
import { NOT_LISTED, formatLeadTime, formatPriceRange, stripDemo } from './format';

/** Key facts — capacity, indicative pricing, and the lead time the caterer published. */
export function ProfileFacts({ caterer }: { caterer: CatererDetail }) {
  const facts = [
    {
      icon: Users,
      label: 'Capacity',
      value:
        caterer.capacityMin != null && caterer.capacityMax != null
          ? `${caterer.capacityMin}–${caterer.capacityMax} guests`
          : NOT_LISTED,
    },
    {
      icon: UtensilsCrossed,
      label: 'Indicative price',
      value: formatPriceRange(caterer.priceMinPp, caterer.priceMaxPp),
    },
    {
      icon: CalendarClock,
      label: 'Booking lead time',
      value: formatLeadTime(caterer.advanceNoticeDays),
    },
  ];

  return (
    <section aria-label="Key facts" className="mt-6 grid gap-4 sm:grid-cols-3">
      {facts.map(({ icon: Icon, label, value }) => (
        <div
          key={label}
          className="rounded-[var(--radius-md)] p-4"
          style={{
            backgroundColor: 'var(--color-surface-raised)',
            border: '1px solid var(--color-line)',
          }}
        >
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
            <Icon size={16} strokeWidth={1.75} aria-hidden className="text-primary" />
            {label}
          </p>
          <p className="mt-1.5 font-medium" style={{ color: 'var(--color-ink)' }}>{value}</p>
        </div>
      ))}
    </section>
  );
}

/** A labelled badge list; an attribute the caterer has not published says so plainly. */
export function AttributeList({
  label,
  values,
  tone = 'neutral',
}: {
  label: string;
  values: string[];
  tone?: 'neutral' | 'secondary';
}) {
  return (
    <>
      <h3 className="mt-6 text-sm font-semibold uppercase tracking-wide text-ink-muted">{label}</h3>
      {values.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {values.map((value) => (
            <li key={value}>
              <Badge tone={tone}>{value}</Badge>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-ink-muted">{NOT_LISTED}</p>
      )}
    </>
  );
}

export function ProfilePackages({ packages }: { packages: CatererPackage[] }) {
  if (packages.length === 0) return null;

  return (
    <section aria-labelledby="packages-heading" className="mt-6">
      <h2
        id="packages-heading"
        className="font-display text-xl font-semibold"
        style={{ color: 'var(--color-ink)' }}
      >
        Packages
      </h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {packages.map((pkg) => (
          <article
            key={pkg.name}
            className="rounded-[var(--radius-lg)] p-5 shadow-card"
            style={{
              backgroundColor: 'var(--color-surface-raised)',
              border: '1px solid var(--color-line)',
            }}
          >
            <div className="flex items-baseline justify-between gap-2">
              <h3
                className="font-display text-lg font-semibold"
                style={{ color: 'var(--color-ink)' }}
              >
                {pkg.name}
              </h3>
              {pkg.pricePerPlate != null && (
                <p className="text-sm font-semibold text-primary">₹{pkg.pricePerPlate}/plate</p>
              )}
            </div>
            {pkg.highlights && pkg.highlights.length > 0 && (
              <ul className="mt-3 space-y-1.5 text-sm" style={{ color: 'var(--color-ink-muted)' }}>
                {pkg.highlights.map((highlight) => (
                  <li key={highlight} className="flex gap-2">
                    <span aria-hidden className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" />
                    {highlight}
                  </li>
                ))}
              </ul>
            )}
          </article>
        ))}
      </div>
      <p className="mt-3 text-xs text-ink-muted">
        Package prices are indicative. Your final quote depends on your menu, guest count, and date.
      </p>
    </section>
  );
}

/**
 * PRD §5.7 asks for an enquiry CTA. Enquiries themselves land in Phase G, so this points at the
 * real next step today: planning the event that produces matches. Caterer and admin sessions get
 * no customer call-to-action rather than a control that leads nowhere.
 */
export function ProfileCta({
  catererId,
  businessName,
}: {
  catererId?: number;
  businessName: string;
}) {
  const { user } = useAuth();
  const [enquiryOpen, setEnquiryOpen] = useState(false);

  if (user !== null && user.role !== 'CUSTOMER') return null;
  const signedIn = user !== null;

  return (
    <section
      aria-labelledby="enquiry-heading"
      className="mt-8 flex flex-col items-start justify-between gap-4 rounded-[var(--radius-lg)] p-6 sm:flex-row sm:items-center sm:p-8"
      style={{
        backgroundColor: 'var(--color-primary-50)',
        border: '1px solid var(--color-line)',
      }}
    >
      <div>
        <h2
          id="enquiry-heading"
          className="font-display text-xl font-semibold"
          style={{ color: 'var(--color-ink)' }}
        >
          Interested in {stripDemo(businessName)}?
        </h2>
        <p className="mt-1 max-w-lg text-sm" style={{ color: 'var(--color-ink-muted)' }}>
          {signedIn
            ? 'Connect with this caterer to get a customized proposal for your event, discuss menu specifics, and confirm pricing.'
            : 'Sign in to tell us about your event — we will match you with this caterer and others that fit your date, guest count, and budget.'}
        </p>
      </div>
      <div className="flex flex-col sm:flex-row items-center gap-3 shrink-0">
        {signedIn && catererId ? (
          <>
            <button
              type="button"
              onClick={() => setEnquiryOpen(true)}
              className={buttonClasses('primary', 'lg')}
            >
              Send Enquiry
            </button>
            <Link
              to="/events/new"
              className="text-xs font-semibold text-primary hover:underline"
            >
              Plan your event
            </Link>
          </>
        ) : (
          <Link
            to={signedIn ? '/events/new' : '/signin'}
            className={`${buttonClasses('primary', 'lg')} shrink-0`}
          >
            {signedIn ? 'Plan your event' : 'Sign in to get started'}
          </Link>
        )}
      </div>

      {enquiryOpen && catererId && (
        <SendEnquiryModal
          catererId={catererId}
          catererName={businessName}
          onClose={() => setEnquiryOpen(false)}
        />
      )}
    </section>
  );
}

/** Header identity block: name, tagline, home city and cuisines. */
export function ProfileHeader({ caterer }: { caterer: CatererDetail }) {
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = caterer.imagePath != null && !imageFailed;

  return (
    <header
      className="mt-4 overflow-hidden rounded-[var(--radius-lg)] shadow-card"
      style={{
        backgroundColor: 'var(--color-surface-raised)',
        border: '1px solid var(--color-line)',
      }}
    >
      {showImage && (
        <div className="relative h-56 sm:h-72 w-full overflow-hidden bg-surface">
          <img
            src={caterer.imagePath ?? ''}
            alt={caterer.businessName}
            className="h-full w-full object-cover"
            onError={() => setImageFailed(true)}
          />
        </div>
      )}
      <div className="p-6 sm:p-8">
        <p className="eyebrow">Caterer profile</p>
        <h1 className="heading-display mt-2 text-3xl sm:text-4xl">{stripDemo(caterer.businessName)}</h1>
        {caterer.tagline && (
          <p className="mt-2 text-lg" style={{ color: 'var(--color-ink-muted)' }}>
            {caterer.tagline}
          </p>
        )}

        <ul className="mt-4 flex flex-wrap gap-1.5">
          <li>
            <Badge tone="primary">
              <MapPin size={12} strokeWidth={1.75} aria-hidden className="mr-1" />
              {caterer.baseCity}
            </Badge>
          </li>
          {caterer.cuisines.map((cuisine) => (
            <li key={cuisine}>
              <Badge>{cuisine}</Badge>
            </li>
          ))}
        </ul>
      </div>
    </header>
  );
}
