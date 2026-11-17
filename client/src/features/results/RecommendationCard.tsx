import { UtensilsCrossed } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import type { RecommendationItem } from '../../lib/events';
import { stripDemo } from '../../lib/format';
import { FactorBreakdown } from './FactorBreakdown';
import { MatchBadge } from './MatchBadge';
import { MatchReasons } from './MatchReasons';
import { RecommendationFacts } from './RecommendationFacts';

const MAX_CUISINE_BADGES = 3;

interface RecommendationCardProps {
  item: RecommendationItem;
  daysUntilEvent: number | null;
  compareSelected: boolean;
  /** True when the comparison limit is reached and this caterer is not one of the selections. */
  compareDisabled: boolean;
  onToggleCompare: (catererId: number) => void;
  onSendEnquiry?: (item: RecommendationItem) => void;
}

export function RecommendationCard({
  item,
  daysUntilEvent,
  compareSelected,
  compareDisabled,
  onToggleCompare,
  onSendEnquiry,
}: RecommendationCardProps) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [item.imagePath]);

  const showImage = item.imagePath != null && !imageFailed;
  const visibleCuisines = item.cuisines.slice(0, MAX_CUISINE_BADGES);
  const extraCuisines = item.cuisines.length - visibleCuisines.length;
  const compareId = `compare-caterer-${item.catererId}`;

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
          src={item.imagePath ?? ''}
          alt=""
          className="h-48 w-full object-cover"
          loading="lazy"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <div
          className="flex h-48 w-full items-center justify-center"
          aria-hidden
          style={{
            background:
              'linear-gradient(135deg, rgba(214,173,101,0.08) 0%, rgba(91,155,213,0.05) 100%)',
          }}
        >
          <UtensilsCrossed
            size={40}
            strokeWidth={1.75}
            style={{ color: 'rgba(214,173,101,0.3)' }}
          />
        </div>
      )}

      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h3
              className="font-display text-lg font-semibold"
              style={{ color: 'var(--color-ink)' }}
            >
              <Link
                to={`/caterers/${item.catererId}`}
                className="rounded-[var(--radius-sm)] transition-colors hover:text-primary"
              >
                {stripDemo(item.businessName)}
              </Link>
            </h3>
            {item.tagline && (
              <p
                className="mt-1 line-clamp-2 text-sm"
                style={{ color: 'var(--color-ink-muted)' }}
              >
                {item.tagline}
              </p>
            )}
          </div>
          <MatchBadge score={item.score} />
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

        {item.reasons.length > 0 && (
          <div
            className="rounded-[var(--radius-sm)] p-3.5"
            style={{
              border: '1px solid var(--color-line)',
              backgroundColor: 'rgba(214,173,101,0.04)',
            }}
          >
            <h4
              className="text-xs font-semibold uppercase tracking-wide"
              style={{ color: 'var(--color-ink-muted)' }}
            >
              Why this match
            </h4>
            <div className="mt-2">
              <MatchReasons reasons={item.reasons} />
            </div>
          </div>
        )}

        <RecommendationFacts item={item} daysUntilEvent={daysUntilEvent} />

        <FactorBreakdown factors={item.factors} />

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-2 border-t border-line/50">
          <div className="flex items-center gap-3">
            {onSendEnquiry && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => onSendEnquiry(item)}
                aria-label={`Send enquiry to ${stripDemo(item.businessName)}`}
              >
                Send Enquiry
              </Button>
            )}
            <Link
              to={`/caterers/${item.catererId}`}
              className="inline-flex min-h-9 items-center text-sm font-semibold text-primary hover:underline"
              aria-label={`View profile of ${stripDemo(item.businessName)}`}
            >
              View profile
            </Link>
          </div>
          <label
            htmlFor={compareId}
            className={`inline-flex min-h-9 items-center gap-2 text-sm font-medium ${
              compareDisabled ? 'cursor-not-allowed text-ink-muted/60' : 'cursor-pointer text-ink'
            }`}
          >
            <input
              id={compareId}
              type="checkbox"
              checked={compareSelected}
              disabled={compareDisabled}
              onChange={() => onToggleCompare(item.catererId)}
              className="h-4 w-4 accent-[var(--color-primary)]"
            />
            Compare
            <span className="sr-only"> {stripDemo(item.businessName)}</span>
          </label>
        </div>
      </div>
    </article>
  );
}
