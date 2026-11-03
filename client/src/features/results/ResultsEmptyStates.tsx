import { Building2, CalendarX, FilterX, MapPin, SearchX, UserX } from 'lucide-react';
import { Link } from 'react-router-dom';

import { buttonClasses } from '../../components/ui/buttonStyles';
import type { RecommendationResult } from '../../lib/events';
import { ExclusionsBreakdown } from './ExclusionsBreakdown';
import { StatusCard } from './ResultsStates';

/**
 * No caterer passed the hard eligibility filters. PRD §5.6: explain honestly and say which
 * requirement to relax — never pad the list with unsuitable caterers.
 *
 * Differentiates 5 distinct eligibility failure situations before falling back to the generic
 * breakdown view.
 */
export function NoEligibleCaterers({ result }: { result: RecommendationResult }) {
  const { totalApproved, filtersFailed, event } = result;

  // Situation 1 — No approved caterers exist on the platform yet
  if (totalApproved === 0) {
    return (
      <StatusCard
        icon={<Building2 size={24} strokeWidth={1.75} aria-hidden />}
        title="No caterers listed yet"
        explanation="No approved caterers are listed on CaterConnect yet. Listings go live after our team reviews them — check back soon."
      >
        <Link to="/discovery" className={buttonClasses('secondary', 'md')}>
          Browse all caterers
        </Link>
      </StatusCard>
    );
  }

  // Situation 2 — Every caterer failed the service-area check (city not covered)
  if (filtersFailed.serviceArea >= totalApproved) {
    return (
      <StatusCard
        icon={<MapPin size={24} strokeWidth={1.75} aria-hidden />}
        title={`No caterers serve ${event.city}`}
        explanation={`All ${totalApproved} approved caterer${totalApproved === 1 ? '' : 's'} on CaterConnect currently operate in different cities. You can update your event city to find available caterers.`}
      >
        <Link to={`/events/${event.id}/edit`} className={buttonClasses('secondary', 'md')}>
          Change event city
        </Link>
      </StatusCard>
    );
  }

  // Situation 3 — Every caterer failed on guest capacity
  if (filtersFailed.capacity >= totalApproved) {
    return (
      <StatusCard
        icon={<UserX size={24} strokeWidth={1.75} aria-hidden />}
        title={`No caterers can accommodate ${event.guestCount} guests`}
        explanation={`All approved caterers in ${event.city} have a maximum capacity below your guest count of ${event.guestCount}. Try adjusting your guest count or check back as more caterers join.`}
      >
        <Link to={`/events/${event.id}/edit`} className={buttonClasses('secondary', 'md')}>
          Adjust guest count
        </Link>
      </StatusCard>
    );
  }

  // Situation 4 — Every caterer failed on advance notice requirement
  if (filtersFailed.notice > 0 && filtersFailed.notice >= totalApproved) {
    return (
      <StatusCard
        icon={<CalendarX size={24} strokeWidth={1.75} aria-hidden />}
        title="Advance notice too short"
        explanation={`All ${totalApproved} caterers in ${event.city} require more advance notice than your event date allows. Consider booking an earlier date or contacting caterers directly.`}
      >
        <Link to={`/events/${event.id}/edit`} className={buttonClasses('secondary', 'md')}>
          Update event date
        </Link>
      </StatusCard>
    );
  }

  // Situation 5 — Generic: some caterers failed multiple filters — show detailed breakdown
  return (
    <StatusCard
      icon={<SearchX size={24} strokeWidth={1.75} aria-hidden />}
      title="No caterers match your requirements yet"
      explanation={`All ${totalApproved} approved caterers were ruled out by at least one of your requirements. Loosening a requirement is the fastest way to widen your matches.`}
    >
      <div className="w-full text-left">
        <ExclusionsBreakdown
          event={result.event}
          filtersFailed={result.filtersFailed}
          excludedCount={result.totalApproved}
        />
      </div>
      <Link to={`/events/${result.event.id}/edit`} className={buttonClasses('secondary', 'md')}>
        Revise requirements
      </Link>
    </StatusCard>
  );
}

/** Eligible caterers exist, but none reach the minimum match score the customer chose. */
export function NoCaterersAboveMinimum({
  minScore,
  totalEligible,
  onClear,
}: {
  minScore: number;
  totalEligible: number;
  onClear: () => void;
}) {
  return (
    <StatusCard
      icon={<FilterX size={24} strokeWidth={1.75} aria-hidden />}
      title="No caterers meet your minimum match score"
      explanation={`No eligible caterer scores ${minScore} or higher right now. Lower the minimum to see all ${totalEligible} matches.`}
    >
      <button type="button" className={buttonClasses('primary', 'md')} onClick={onClear}>
        Show all matches
      </button>
    </StatusCard>
  );
}
