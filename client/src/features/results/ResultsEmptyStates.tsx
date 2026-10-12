import { FilterX, SearchX } from 'lucide-react';
import { Link } from 'react-router-dom';

import { buttonClasses } from '../../components/ui/buttonStyles';
import type { RecommendationResult } from '../../lib/events';
import { ExclusionsBreakdown } from './ExclusionsBreakdown';
import { StatusCard } from './ResultsStates';

/**
 * No caterer passed the hard eligibility filters. PRD §5.6: explain honestly and say which
 * requirement to relax — never pad the list with unsuitable caterers.
 */
export function NoEligibleCaterers({ result }: { result: RecommendationResult }) {
  return (
    <StatusCard
      icon={<SearchX size={24} strokeWidth={1.75} aria-hidden />}
      title="No caterers match your requirements yet"
      explanation={
        result.totalApproved === 0
          ? 'No approved caterers are listed on CaterConnect yet. Listings go live after our team reviews them — check back soon.'
          : `All ${result.totalApproved} approved caterers were ruled out by at least one of your requirements. Loosening a requirement is the fastest way to widen your matches.`
      }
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
