import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { UserRole } from '@caterconnect/shared';

import type { CatererDetail } from '../src/features/discovery/api';
import { AuthProvider } from '../src/lib/auth-provider';
import type { SessionUser } from '../src/lib/auth';
import { AppRoutes } from '../src/router';

type FetchHandler = (url: string) => Response | Promise<Response>;

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function sessionUser(role: UserRole): SessionUser {
  return { id: 9, role, email: `${role.toLowerCase()}@example.com`, fullName: 'Test User' };
}

type FetchRoute = [prefix: string, handler: FetchHandler];

/** `session: null` signs the visitor out — profiles are public, so the page still renders. */
function stubApi(session: UserRole | null, routes: FetchRoute[]): void {
  const fetchMock = vi.fn((input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (url.startsWith('/api/auth/')) {
      return Promise.resolve(
        session === null
          ? jsonResponse(401, { error: { code: 'UNAUTHENTICATED', message: 'Not signed in.' } })
          : jsonResponse(200, { data: { user: sessionUser(session) } })
      );
    }
    const match = routes.find(([prefix]) => url.startsWith(prefix));
    if (!match) throw new Error(`Unexpected fetch in test: ${url}`);
    return Promise.resolve(match[1](url));
  });
  vi.stubGlobal('fetch', fetchMock);
}

function renderProfile(id = 5): void {
  render(
    <MemoryRouter initialEntries={[`/caterers/${id}`]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

const CATERER: CatererDetail = {
  id: 5,
  businessName: 'Royal Feast Caterers',
  tagline: 'Mughlai specialists for grand celebrations',
  baseCity: 'Pune',
  serviceAreas: ['Pune', 'Mumbai'],
  cuisines: ['North Indian', 'Mughlai'],
  eventTypes: ['Wedding', 'Corporate'],
  mealTypes: ['Vegetarian'],
  capacityMin: 50,
  capacityMax: 500,
  priceMinPp: 400,
  priceMaxPp: 800,
  advanceNoticeDays: 7,
  imagePath: null,
  intro: 'Three generations of Mughlai cooks.',
  packages: [
    { name: 'Grand Wedding', pricePerPlate: 750, highlights: ['Live kebab counter', 'Eight desserts'] },
  ],
};

const SPARSE_CATERER: CatererDetail = {
  ...CATERER,
  id: 6,
  businessName: 'Bare Bones Kitchen',
  tagline: null,
  intro: null,
  serviceAreas: [],
  eventTypes: [],
  mealTypes: [],
  priceMinPp: null,
  priceMaxPp: null,
  advanceNoticeDays: null,
  packages: [],
};

function stubCaterer(caterer: CatererDetail, status = 200): void {
  stubApi(null, [
    [
      `/api/caterers/${caterer.id}`,
      () =>
        status === 200
          ? jsonResponse(200, { data: caterer })
          : jsonResponse(status, {
              error: { code: 'NOT_FOUND', message: 'That caterer does not exist.' },
            }),
    ],
  ]);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Caterer profile page', () => {
  it('shows a loading state before the profile arrives', async () => {
    stubApi(null, [['/api/caterers/5', () => new Promise<Response>(() => {})]]);

    renderProfile();

    const loading = () => screen.getByRole('status', { name: 'Loading caterer profile' });
    expect(loading()).toBeInTheDocument();

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(loading()).toBeInTheDocument();
  });

  it('renders the details the caterer has published', async () => {
    stubCaterer(CATERER);

    renderProfile();

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Royal Feast Caterers' })
    ).toBeInTheDocument();
    expect(screen.getByText('Mughlai specialists for grand celebrations')).toBeInTheDocument();
    expect(screen.getByText('Three generations of Mughlai cooks.')).toBeInTheDocument();

    const facts = screen.getByRole('region', { name: 'Key facts' });
    expect(within(facts).getByText('50–500 guests')).toBeInTheDocument();
    expect(within(facts).getByText('₹400–₹800 per plate')).toBeInTheDocument();
    expect(within(facts).getByText("7 days' notice")).toBeInTheDocument();

    expect(screen.getByRole('heading', { name: 'Event types' })).toBeInTheDocument();
    expect(screen.getByText('Corporate')).toBeInTheDocument();
    expect(screen.getByText('Wedding')).toBeInTheDocument();
    expect(screen.getByText('Mumbai')).toBeInTheDocument();

    expect(screen.getByRole('heading', { name: 'Packages' })).toBeInTheDocument();
    expect(screen.getByText('Grand Wedding')).toBeInTheDocument();
    expect(screen.getByText('₹750/plate')).toBeInTheDocument();
    expect(screen.getByText('Live kebab counter')).toBeInTheDocument();
  });

  it('says plainly which attributes the caterer has not published', async () => {
    stubCaterer(SPARSE_CATERER);

    renderProfile(6);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Bare Bones Kitchen' })
    ).toBeInTheDocument();

    const facts = screen.getByRole('region', { name: 'Key facts' });
    expect(within(facts).getByText('Price on request')).toBeInTheDocument();
    expect(within(facts).getByText('Lead time not listed')).toBeInTheDocument();

    expect(screen.getAllByText('Not listed')).toHaveLength(3);
    expect(screen.getByText("This caterer hasn't added a description yet.")).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Packages' })).not.toBeInTheDocument();
  });

  it('invites a signed-out visitor to sign in rather than promising an enquiry', async () => {
    stubCaterer(CATERER);

    renderProfile();

    await screen.findByRole('heading', { level: 1, name: 'Royal Feast Caterers' });

    const cta = screen.getByRole('link', { name: 'Sign in to get started' });
    expect(cta).toHaveAttribute('href', '/signin');
    expect(screen.getByText(/Sign in to tell us about your event/)).toBeInTheDocument();
  });

  it('points a signed-in customer at event planning', async () => {
    stubApi('CUSTOMER', [
      ['/api/caterers/5', () => jsonResponse(200, { data: CATERER })],
    ]);

    renderProfile();

    await screen.findByRole('heading', { level: 1, name: 'Royal Feast Caterers' });

    expect(screen.getByRole('link', { name: 'Plan your event' })).toHaveAttribute(
      'href',
      '/events/new'
    );
  });

  it('offers no customer call-to-action to a signed-in caterer', async () => {
    stubApi('CATERER', [
      ['/api/caterers/5', () => jsonResponse(200, { data: CATERER })],
    ]);

    renderProfile();

    await screen.findByRole('heading', { level: 1, name: 'Royal Feast Caterers' });

    expect(
      screen.queryByRole('heading', { name: /Interested in Royal Feast Caterers/ })
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Plan your event' })).not.toBeInTheDocument();
  });

  it('explains that a profile is not available when the API returns 404', async () => {
    stubCaterer(CATERER, 404);

    renderProfile();

    expect(
      await screen.findByRole('heading', { name: 'This caterer profile is not available' })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse caterers' })).toHaveAttribute(
      'href',
      '/discover'
    );
  });

  it('offers a retry after a service failure and recovers', async () => {
    let shouldFail = true;
    stubApi(null, [
      [
        '/api/caterers/5',
        () =>
          shouldFail
            ? jsonResponse(500, {
                error: { code: 'INTERNAL_ERROR', message: 'Something broke.' },
              })
            : jsonResponse(200, { data: CATERER }),
      ],
    ]);

    renderProfile();

    expect(
      await screen.findByRole('heading', { name: "We couldn't load this profile" })
    ).toBeInTheDocument();

    shouldFail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Royal Feast Caterers' })
    ).toBeInTheDocument();
  });
});
