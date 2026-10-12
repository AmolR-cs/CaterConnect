import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../src/router';
import { AuthProvider } from '../src/lib/auth-provider';
import type { CatererListResult } from '../src/features/discovery/api';

type FetchHandler = (url: string) => Response | Promise<Response>;

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function listResult(overrides: Partial<CatererListResult> = {}): CatererListResult {
  return { items: [], total: 0, page: 1, pageSize: 12, pageCount: 1, ...overrides };
}

function stubFetch(handler: FetchHandler): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn((input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input.toString();
    return Promise.resolve(handler(url));
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function withRoutes(caterers: FetchHandler): FetchHandler {
  return (url) => {
    if (url.startsWith('/api/auth/')) {
      return jsonResponse(401, { error: { code: 'UNAUTHENTICATED', message: 'Not signed in.' } });
    }
    if (url.startsWith('/api/caterers')) return caterers(url);
    throw new Error(`Unexpected fetch in test: ${url}`);
  };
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

async function flushSessionCheck() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

const CATERER_A = {
  id: 1,
  businessName: 'Royal Feast Caterers',
  tagline: 'Mughlai specialists for grand celebrations',
  baseCity: 'Mumbai',
  serviceAreas: ['Mumbai', 'Thane'],
  cuisines: ['Mughlai', 'North Indian'],
  eventTypes: ['Wedding'],
  mealTypes: ['Veg', 'Non-Veg'],
  capacityMin: 50,
  capacityMax: 500,
  priceMinPp: 400,
  priceMaxPp: 800,
  advanceNoticeDays: 7,
  imagePath: null,
};

const CATERER_B = { ...CATERER_A, id: 2, businessName: 'Green Leaf Kitchen', baseCity: 'Pune' };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Discovery page', () => {
  it('shows a loading state while results are being fetched', async () => {
    stubFetch(
      withRoutes(() => new Promise<Response>(() => {}))
    );

    renderAt('/discover');
    await flushSessionCheck();

    expect(screen.getByRole('status', { name: 'Loading caterers' })).toBeInTheDocument();
  });

  it('renders caterer results with links to their profiles', async () => {
    stubFetch(
      withRoutes(() =>
        jsonResponse(200, {
          data: listResult({ items: [CATERER_A, CATERER_B], total: 2 }),
        })
      )
    );

    renderAt('/discover');

    expect(
      await screen.findByRole('heading', { name: 'Royal Feast Caterers' })
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Green Leaf Kitchen' })).toBeInTheDocument();
    expect(screen.getByText('Showing 2 of 2 caterers')).toBeInTheDocument();

    const profileLink = screen
      .getAllByRole('link', { name: 'View profile of Royal Feast Caterers' })
      .find((link) => link.getAttribute('href') === '/caterers/1');
    expect(profileLink).toBeDefined();
  });

  it('paginates through results with the page controls', async () => {
    stubFetch(
      withRoutes((url) =>
        jsonResponse(200, {
          data: url.includes('page=2')
            ? listResult({ items: [CATERER_B], total: 4, page: 2, pageSize: 3, pageCount: 2 })
            : listResult({ items: [CATERER_A], total: 4, page: 1, pageSize: 3, pageCount: 2 }),
        })
      )
    );

    renderAt('/discover');

    expect(
      await screen.findByRole('heading', { name: 'Royal Feast Caterers' })
    ).toBeInTheDocument();
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(
      await screen.findByRole('heading', { name: 'Green Leaf Kitchen' })
    ).toBeInTheDocument();
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  it('shows the empty state when no caterers match', async () => {
    stubFetch(
      withRoutes(() => jsonResponse(200, { data: listResult() }))
    );

    renderAt('/discover?city=Pune');

    expect(
      await screen.findByRole('heading', { name: 'No caterers match your filters' })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear all filters' })).toBeInTheDocument();
  });

  it('shows an error state and recovers after retrying', async () => {
    let shouldFail = true;
    stubFetch(
      withRoutes(() =>
        shouldFail
          ? jsonResponse(500, { error: { code: 'INTERNAL_ERROR', message: 'Something broke.' } })
          : jsonResponse(200, { data: listResult({ items: [CATERER_A], total: 1 }) })
      )
    );

    renderAt('/discover');

    expect(
      await screen.findByRole('heading', { name: "We couldn't load caterers" })
    ).toBeInTheDocument();

    shouldFail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(
      await screen.findByRole('heading', { name: 'Royal Feast Caterers' })
    ).toBeInTheDocument();
  });
});

describe('Routing', () => {
  it('renders the not-found page for unknown routes', async () => {
    stubFetch(
      withRoutes(() => jsonResponse(200, { data: listResult() }))
    );

    renderAt('/this-route-does-not-exist');
    await flushSessionCheck();

    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse caterers' })).toHaveAttribute(
      'href',
      '/discover'
    );
  });

  it('still renders the sign-in page', async () => {
    stubFetch(
      withRoutes(() => jsonResponse(200, { data: listResult() }))
    );

    renderAt('/signin');

    expect(
      await screen.findByRole('heading', { name: 'Sign in to CaterConnect' })
    ).toBeInTheDocument();
  });
});
