import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

import type { RecommendationSort } from '@caterconnect/shared';

/**
 * Sort and minimum-match live in the URL so a results view survives reload and back-navigation.
 * Values are parsed defensively — the query string is user-editable input.
 */
export function useResultsQuery(): {
  sort: RecommendationSort;
  minScore: number | undefined;
  updateParams: (changes: Record<string, string | null>) => void;
} {
  const [searchParams, setSearchParams] = useSearchParams();

  const sort: RecommendationSort = searchParams.get('sort') === 'price' ? 'price' : 'score';
  const rawMinScore = searchParams.get('minScore');
  const parsedMinScore = rawMinScore === null ? Number.NaN : Number(rawMinScore);
  const minScore =
    Number.isInteger(parsedMinScore) && parsedMinScore >= 0 && parsedMinScore <= 100
      ? parsedMinScore
      : undefined;

  const updateParams = useCallback(
    (changes: Record<string, string | null>) => {
      setSearchParams((previous) => {
        const next = new URLSearchParams(previous);
        for (const [key, value] of Object.entries(changes)) {
          if (value == null || value === '') {
            next.delete(key);
          } else {
            next.set(key, value);
          }
        }
        return next;
      });
    },
    [setSearchParams]
  );

  return { sort, minScore, updateParams };
}
