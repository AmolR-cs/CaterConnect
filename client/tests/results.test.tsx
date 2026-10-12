import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../src/router';
import { AuthProvider } from '../src/lib/auth-provider';
import type {
  EventDto,
  RecommendationItem,
  RecommendationResult,
} from '../src/lib/events';

type FetchHandler = (url: string, init?: RequestInit) => Response | Promise<Response>;

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function stubFetch(handler: FetchHandler): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString();
    return Promise.resolve(handler(url, init));
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const CUSTOMER = { id: 3, role: 'CUSTOMER', email: 'asha@example.com', fullName: 'Asha Rao' };

function signedIn(routes: [prefix: string, handler: FetchHandler][]): ReturnType<typeof vi.fn> {
  return stubFetch((url, init) => {
    if (url.startsWith('/api/auth/')) return jsonResponse(200, { data: { user: CUSTOMER } });
    const match = routes.find(([prefix]) => url.startsWith(prefix));
    if (!match) throw new Error(`Unexpected fetch in test: ${url}`);
    return match[1](url, init);
  });
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

function futureDate(daysAhead: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

const EVENT: EventDto = {
  id: 7,
  eventType: 'Wedding',
  eventDate: futureDate(30),
  city: 'Pune',
  guestCount: 150,
  cuisine: 'North Indian',
  mealType: 'Vegetarian',
  maxBudget: 120000,
  additionalNotes: null,
  status: 'ACTIVE',
  isComplete: true,
  createdAt: '2026-10-01T10:00:00.000Z',
  updatedAt: '2026-10-02T10:00:00.000Z',
};

const ITEM_A: RecommendationItem = {
  catererId: 11,
  businessName: 'Royal Feast Caterers',
  tagline: 'Mughlai specialists for grand celebrations',
  baseCity: 'Pune',
  serviceAreas: ['Pune', 'Mumbai'],
  cuisines: ['North Indian', 'Mughlai'],
  eventTypes: ['Wedding'],
  mealTypes: ['Vegetarian', 'Non-Vegetarian'],
  capacityMin: 50,
  capacityMax: 500,
  priceMinPp: 400,
  priceMaxPp: 800,
  advanceNoticeDays: 7,
  imagePath: null,
  score: 82,
  factors: {
    budgetFit: 24,
    location: 15,
    cuisineVersatility: 12,
    eventTypeFocus: 10,
    capacityFit: 10,
    mealTypeFocus: 8,
    profileCompleteness: 3,
  },
  reasons: ['Serves events in Pune', 'Offers North Indian catering', 'Can host 150 guests'],
};

const ITEM_B: RecommendationItem = {
  ...ITEM_A,
  catererId: 12,
  businessName: 'Green Leaf Kitchen',
  score: 74,
};

const NO_FAILURES = {
  serviceArea: 0,
  eventType: 0,
  capacity: 0,
  cuisine: 0,
  mealType: 0,
  notice: 0,
};

function recommendationResult(
  overrides: Partial<RecommendationResult> = {}
): RecommendationResult {
  return {
    event: EVENT,
    totalApproved: 3,
    totalEligible: 2,
    filtersFailed: NO_FAILURES,
    results: [ITEM_A, ITEM_B],
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Results page', () => {
  it('renders ranked recommendations with match scores and reasons', async () => {
    signedIn([
      [
        '/api/events/7/recommendations',
        () =>
          jsonResponse(200, {
            data: recommendationResult({
              totalApproved: 4,
              totalEligible: 1,
              results: [ITEM_A],
              filtersFailed: {
                serviceArea: 1,
                eventType: 2,
                capacity: 1,
                cuisine: 0,
                mealType: 0,
                notice: 1,
              },
            }),
          }),
      ],
    ]);

    renderAt('/events/7/results');

    expect(await screen.findByRole('heading', { name: 'Your matches' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Royal Feast Caterers' })).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'View profile of Royal Feast Caterers' })
    ).toHaveAttribute('href', '/caterers/11');
    expect(screen.getByText('Match')).toBeInTheDocument();
    expect(screen.getByText('82')).toBeInTheDocument();
    expect(screen.getByText('Serves events in Pune')).toBeInTheDocument();
    expect(screen.getByText('Offers North Indian catering')).toBeInTheDocument();
    expect(screen.getByText(/1 of 1 eligible caterer/)).toBeInTheDocument();
    expect(screen.getByText('Why 3 other caterers were excluded')).toBeInTheDocument();
    expect(screen.getByText("1 caterer doesn't serve events in Pune")).toBeInTheDocument();
  });

  it('explains exclusions when no caterer matches the requirements', async () => {
    signedIn([
      [
        '/api/events/7/recommendations',
        () =>
          jsonResponse(200, {
            data: recommendationResult({
              totalApproved: 3,
              totalEligible: 0,
              results: [],
              filtersFailed: {
                serviceArea: 2,
                eventType: 1,
                capacity: 0,
                cuisine: 0,
                mealType: 0,
                notice: 1,
              },
            }),
          }),
      ],
    ]);

    renderAt('/events/7/results');

    expect(
      await screen.findByRole('heading', { name: 'No caterers match your requirements yet' })
    ).toBeInTheDocument();
    expect(screen.getByText('Why 3 other caterers were excluded')).toBeInTheDocument();
    expect(screen.getByText("2 caterers don't serve events in Pune")).toBeInTheDocument();
    expect(screen.getByText("1 caterer doesn't take on Wedding events")).toBeInTheDocument();
    const reviseLinks = screen.getAllByRole('link', { name: 'Revise requirements' });
    expect(
      reviseLinks.some((link) => link.getAttribute('href') === '/events/7/edit')
    ).toBe(true);
  });

  it('explains that recommendations are not available yet', async () => {
    signedIn([
      [
        '/api/events/7/recommendations',
        () =>
          jsonResponse(409, {
            error: {
              code: 'EVENT_NOT_ACTIVE',
              message: 'Submit your event to see recommendations.',
            },
          }),
      ],
    ]);

    renderAt('/events/7/results');

    expect(
      await screen.findByRole('heading', { name: 'Recommendations are not available yet' })
    ).toBeInTheDocument();
    expect(screen.getByText('Submit your event to see recommendations.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Review and submit the event' })).toHaveAttribute(
      'href',
      '/events/7/edit'
    );
  });

  it('refetches with the chosen sort order', async () => {
    const urls: string[] = [];
    signedIn([
      [
        '/api/events/7/recommendations',
        (url) => {
          urls.push(url);
          return jsonResponse(200, { data: recommendationResult() });
        },
      ],
    ]);

    renderAt('/events/7/results');

    expect(await screen.findByRole('heading', { name: 'Your matches' })).toBeInTheDocument();
    expect(urls).toEqual(['/api/events/7/recommendations']);

    fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'price' } });

    await waitFor(() => {
      expect(urls).toContain('/api/events/7/recommendations?sort=price');
    });
    expect(await screen.findByRole('heading', { name: 'Your matches' })).toBeInTheDocument();
  });

  it('filters by minimum match score and can clear the filter', async () => {
    const urls: string[] = [];
    signedIn([
      [
        '/api/events/7/recommendations',
        (url) => {
          urls.push(url);
          if (url.includes('minScore=80')) {
            return jsonResponse(200, {
              data: recommendationResult({
                totalApproved: 2,
                totalEligible: 2,
                results: [],
                filtersFailed: NO_FAILURES,
              }),
            });
          }
          return jsonResponse(200, { data: recommendationResult() });
        },
      ],
    ]);

    renderAt('/events/7/results');

    expect(await screen.findByRole('heading', { name: 'Your matches' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Minimum match'), { target: { value: '80' } });

    expect(
      await screen.findByRole('heading', { name: 'No caterers meet your minimum match score' })
    ).toBeInTheDocument();
    expect(urls).toContain('/api/events/7/recommendations?minScore=80');
    expect(screen.getByText(/No eligible caterer scores 80 or higher right now/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Show all matches' }));

    expect(
      await screen.findByRole('heading', { name: 'Royal Feast Caterers' })
    ).toBeInTheDocument();
    expect(urls[urls.length - 1]).toBe('/api/events/7/recommendations');
  });
});
