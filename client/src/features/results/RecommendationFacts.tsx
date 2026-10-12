import { CalendarClock, CalendarDays, MapPin, Users, UtensilsCrossed } from 'lucide-react';
import type { ReactNode } from 'react';

import type { RecommendationItem } from '../../lib/events';
import {
  NOT_LISTED,
  formatCapacity,
  formatLeadTimeForEvent,
  formatPriceRange,
} from '../discovery/format';

const ICON_CLASSES = 'mt-0.5 shrink-0 text-primary';

interface RecommendationFactsProps {
  item: RecommendationItem;
  /** Whole days until the event, so lead time can be stated against the customer's date. */
  daysUntilEvent: number | null;
}

/** Card facts — every value comes from the caterer's own listing (PRD §5.5: real data only). */
export function RecommendationFacts({ item, daysUntilEvent }: RecommendationFactsProps) {
  const facts: { icon: ReactNode; label: string; value: string }[] = [
    {
      icon: <MapPin size={16} strokeWidth={1.75} aria-hidden className={ICON_CLASSES} />,
      label: 'Location',
      value:
        item.serviceAreas.length > 1
          ? `${item.baseCity} + ${item.serviceAreas.length - 1} more areas`
          : item.baseCity,
    },
    {
      icon: <CalendarDays size={16} strokeWidth={1.75} aria-hidden className={ICON_CLASSES} />,
      label: 'Event types',
      value: item.eventTypes.length > 0 ? item.eventTypes.join(', ') : NOT_LISTED,
    },
    {
      icon: <Users size={16} strokeWidth={1.75} aria-hidden className={ICON_CLASSES} />,
      label: 'Capacity',
      value: formatCapacity(item),
    },
    {
      icon: <UtensilsCrossed size={16} strokeWidth={1.75} aria-hidden className={ICON_CLASSES} />,
      label: 'Indicative price',
      value: formatPriceRange(item.priceMinPp, item.priceMaxPp),
    },
    {
      icon: <CalendarClock size={16} strokeWidth={1.75} aria-hidden className={ICON_CLASSES} />,
      label: 'Booking lead time',
      value: formatLeadTimeForEvent(item.advanceNoticeDays, daysUntilEvent),
    },
  ];

  return (
    <dl className="mt-auto grid gap-1.5 text-sm text-ink-muted">
      {facts.map(({ icon, label, value }) => (
        <div key={label} className="flex items-start gap-2">
          {icon}
          <dt className="sr-only">{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
