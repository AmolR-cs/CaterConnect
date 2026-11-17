import { MapPin, Users, UtensilsCrossed } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { Badge } from '../../components/ui/Badge';
import type { CatererSummary } from './api';
import { formatCapacity, formatPriceRange, stripDemo } from './format';

const MAX_CUISINE_BADGES = 3;

export function CatererCard({ caterer }: { caterer: CatererSummary }) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [caterer.imagePath]);

  const showImage = caterer.imagePath != null && !imageFailed;
  const visibleCuisines = caterer.cuisines.slice(0, MAX_CUISINE_BADGES);
  const extraCuisines = caterer.cuisines.length - visibleCuisines.length;

  return (
    <article
      className="flex h-full flex-col overflow-hidden rounded-[var(--radius-lg)] shadow-card card-interactive"
      style={{
        backgroundColor: 'var(--color-surface-raised)',
        border: '1px solid var(--color-line)',
      }}
    >
      {showImage ? (
        <img
          src={caterer.imagePath ?? ''}
          alt=""
          className="h-48 w-full object-cover"
          loading="lazy"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <div
          className="flex h-48 w-full items-center justify-center"
          style={{
            background: 'linear-gradient(135deg, rgba(214,173,101,0.08), rgba(91,155,213,0.05))',
          }}
          aria-hidden
        >
          <UtensilsCrossed
            size={40}
            strokeWidth={1.75}
            style={{ color: 'rgba(214,173,101,0.3)' }}
          />
        </div>
      )}

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div>
          <h3 className="font-display text-lg font-semibold" style={{ color: 'var(--color-ink)' }}>
            <Link
              to={`/caterers/${caterer.id}`}
              className="rounded-[var(--radius-sm)] transition-colors hover:text-primary"
            >
              {stripDemo(caterer.businessName)}
            </Link>
          </h3>
          {caterer.tagline && (
            <p
              className="mt-1 line-clamp-2 text-sm"
              style={{ color: 'var(--color-ink-muted)' }}
            >
              {caterer.tagline}
            </p>
          )}
        </div>

        {visibleCuisines.length > 0 && (
          <ul className="flex flex-wrap gap-1.5" aria-label="Cuisines">
            {visibleCuisines.map((cuisine) => (
              <li key={cuisine}>
                <Badge tone="primary">{cuisine}</Badge>
              </li>
            ))}
            {extraCuisines > 0 && (
              <li>
                <Badge>+{extraCuisines} more</Badge>
              </li>
            )}
          </ul>
        )}

        <dl className="mt-auto grid gap-1.5 text-sm" style={{ color: 'var(--color-ink-muted)' }}>
          <div className="flex items-center gap-2">
            <MapPin
              size={16}
              strokeWidth={1.75}
              aria-hidden
              className="shrink-0"
              style={{ color: 'var(--color-primary)' }}
            />
            <dt className="sr-only">Location</dt>
            <dd>
              {caterer.baseCity}
              {caterer.serviceAreas.length > 1 && ` + ${caterer.serviceAreas.length - 1} more areas`}
            </dd>
          </div>
          <div className="flex items-center gap-2">
            <Users
              size={16}
              strokeWidth={1.75}
              aria-hidden
              className="shrink-0"
              style={{ color: 'var(--color-primary)' }}
            />
            <dt className="sr-only">Capacity</dt>
            <dd>{formatCapacity(caterer)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <UtensilsCrossed
              size={16}
              strokeWidth={1.75}
              aria-hidden
              className="shrink-0"
              style={{ color: 'var(--color-primary)' }}
            />
            <dt className="sr-only">Indicative price</dt>
            <dd>{formatPriceRange(caterer.priceMinPp, caterer.priceMaxPp)}</dd>
          </div>
        </dl>

        <Link
          to={`/caterers/${caterer.id}`}
          className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold hover:underline"
          style={{ color: 'var(--color-primary)' }}
          aria-label={`View profile of ${stripDemo(caterer.businessName)}`}
        >
          View profile
        </Link>
      </div>
    </article>
  );
}
