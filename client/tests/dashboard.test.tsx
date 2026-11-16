import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../src/router';
import { AuthProvider } from '../src/lib/auth-provider';
import type { EventDto } from '../src/lib/events';
import type { EnquiryListItem, AgreementDto } from '../src/lib/workflow';
import type { OwnCatererProfile } from '../src/lib/caterers';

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

const CUSTOMER = { id: 1, role: 'CUSTOMER', email: 'riya@example.com', fullName: 'Riya Sharma' };
const CATERER = { id: 2, role: 'CATERER', email: 'arjun@example.com', fullName: 'Arjun Mehta' };

function signedInAs(
  user: typeof CUSTOMER | typeof CATERER,
  routes: [prefix: string, handler: FetchHandler][]
): ReturnType<typeof vi.fn> {
  return stubFetch((url, init) => {
    if (url.startsWith('/api/auth/me')) return jsonResponse(200, { data: { user } });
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

const MOCK_EVENTS: EventDto[] = [
  {
    id: 10,
    eventType: 'Wedding',
    eventDate: '2026-11-20',
    city: 'Mumbai',
    guestCount: 200,
    cuisine: 'North Indian',
    mealType: 'Mixed',
    maxBudget: 250000,
    additionalNotes: 'Need live counters',
    isComplete: true,
    status: 'ACTIVE',
    createdAt: '2026-10-10T10:00:00Z',
    updatedAt: '2026-10-10T10:00:00Z',
  },
];

const MOCK_ENQUIRIES: EnquiryListItem[] = [
  {
    id: 101,
    customerId: 1,
    customerName: 'Riya Sharma',
    catererId: 2,
    catererBusinessName: 'Spice Route Kitchen',
    status: 'SENT',
    message: 'Hello, looking for catering.',
    createdAt: '2026-10-11T10:00:00Z',
    updatedAt: '2026-10-11T10:00:00Z',
    event: {
      id: 10,
      eventType: 'Wedding',
      eventDate: '2026-11-20',
      city: 'Mumbai',
      guestCount: 200,
      cuisine: 'North Indian',
      mealType: 'Mixed',
      maxBudget: 250000,
    },
  },
];

const MOCK_AGREEMENTS: AgreementDto[] = [
  {
    id: 201,
    enquiryId: 101,
    quotationId: 50,
    customerId: 1,
    catererId: 2,
    finalPrice: 220000,
    status: 'ACCEPTED',
    cancelReason: null,
    createdAt: '2026-10-12T10:00:00Z',
    updatedAt: '2026-10-12T10:00:00Z',
  },
];

const MOCK_CATERER_PROFILE: OwnCatererProfile = {
  id: 2,
  businessName: 'Spice Route Kitchen',
  tagline: 'Heirloom North Indian menus',
  intro: 'Experienced wedding catering team',
  baseCity: 'Mumbai',
  serviceAreas: ['Mumbai', 'Pune'],
  cuisines: ['North Indian', 'Mughlai'],
  eventTypes: ['Wedding', 'Reception'],
  mealTypes: ['Vegetarian', 'Non-Vegetarian'],
  capacityMin: 100,
  capacityMax: 1000,
  priceMinPp: 400,
  priceMaxPp: 900,
  advanceNoticeDays: 7,
  imagePath: null,
  packages: [],
  moderationStatus: 'PENDING_REVIEW',
  profileCompletion: 85,
};

describe('Customer Dashboard', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders customer overview with events, enquiries, and agreements summary', async () => {
    signedInAs(CUSTOMER, [
      ['/api/events', () => jsonResponse(200, { data: MOCK_EVENTS })],
      ['/api/enquiries', () => jsonResponse(200, { data: MOCK_ENQUIRIES })],
      ['/api/agreements', () => jsonResponse(200, { data: MOCK_AGREEMENTS })],
    ]);

    renderAt('/dashboard');

    expect(await screen.findByRole('heading', { level: 1, name: /Welcome, Riya Sharma/i })).toBeInTheDocument();
    expect(screen.getByText('Customer Overview')).toBeInTheDocument();

    // Verify metrics rendered
    expect(screen.getByText('Total Events')).toBeInTheDocument();
    expect(screen.getByText('Open Enquiries')).toBeInTheDocument();
    expect(screen.getByText('Confirmed Agreements')).toBeInTheDocument();

    // Verify recent events & enquiries
    expect(screen.getByText('Spice Route Kitchen')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Plan New Event' })).toHaveAttribute('href', '/events/new');
  });

  it('displays empty state call-to-actions when customer has no events', async () => {
    signedInAs(CUSTOMER, [
      ['/api/events', () => jsonResponse(200, { data: [] })],
      ['/api/enquiries', () => jsonResponse(200, { data: [] })],
      ['/api/agreements', () => jsonResponse(200, { data: [] })],
    ]);

    renderAt('/dashboard');

    expect(await screen.findByText('No events created yet')).toBeInTheDocument();
    expect(screen.getByText('No enquiries sent yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Plan First Event' })).toHaveAttribute('href', '/events/new');
  });
});

describe('Caterer Dashboard', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders caterer workspace with moderation status banner and enquiries metrics', async () => {
    signedInAs(CATERER, [
      ['/api/caterers/profile', () => jsonResponse(200, { data: MOCK_CATERER_PROFILE })],
      ['/api/enquiries', () => jsonResponse(200, { data: MOCK_ENQUIRIES })],
      ['/api/agreements', () => jsonResponse(200, { data: MOCK_AGREEMENTS })],
    ]);

    renderAt('/dashboard');

    expect(await screen.findByRole('heading', { level: 1, name: 'Spice Route Kitchen' })).toBeInTheDocument();
    expect(screen.getByText('Profile Under Review (Pending Moderation)')).toBeInTheDocument();
    expect(screen.getByText('New Enquiries')).toBeInTheDocument();
    expect(screen.getByText('Riya Sharma')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Incoming Enquiries/i })).toHaveAttribute('href', '/enquiries');
  });

  it('renders profile strength, pipeline value, and enquiry filter tabs (P7 enhancements)', async () => {
    signedInAs(CATERER, [
      ['/api/caterers/profile', () => jsonResponse(200, { data: MOCK_CATERER_PROFILE })],
      ['/api/enquiries', () => jsonResponse(200, { data: MOCK_ENQUIRIES })],
      ['/api/agreements', () => jsonResponse(200, { data: MOCK_AGREEMENTS })],
    ]);

    renderAt('/dashboard');

    // Profile strength card
    expect(await screen.findByText('Profile Strength')).toBeInTheDocument();
    expect(screen.getByText('85%')).toBeInTheDocument();
    expect(screen.getByText('Business tagline')).toBeInTheDocument();

    // Pipeline value: active enquiry (2,50,000) + accepted agreement (2,20,000) = 4,70,000
    expect(screen.getByText('Pipeline Value')).toBeInTheDocument();
    expect(screen.getByText('₹4,70,000')).toBeInTheDocument();

    // Enquiry tabs
    expect(screen.getByRole('tab', { name: 'All (1)' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'New (1)' })).toBeInTheDocument();

    // Per-plate budget and quick action
    expect(screen.getByText(/~₹1,250\/plate/)).toBeInTheDocument();
    expect(screen.getByText(/Prepare Quote/)).toBeInTheDocument();
  });
});
