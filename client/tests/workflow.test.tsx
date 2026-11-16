import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../src/router';
import { AuthProvider } from '../src/lib/auth-provider';
import type { EnquiryDetail, EnquiryListItem, AgreementDto } from '../src/lib/workflow';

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

const CUSTOMER = { id: 3, role: 'CUSTOMER', email: 'customer@example.com', fullName: 'Asha Rao' };
const _CATERER_USER = { id: 5, role: 'CATERER', email: 'caterer@example.com', fullName: 'Royal Caterers' };

function signedInAs(
  user: typeof CUSTOMER | typeof _CATERER_USER,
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

const MOCK_ENQUIRIES_CUSTOMER: EnquiryListItem[] = [
  {
    id: 101,
    customerId: 3,
    customerName: 'Asha Rao',
    catererId: 5,
    catererBusinessName: 'Royal Feast Caterers',
    status: 'QUOTED',
    message: 'Looking for a grand feast',
    createdAt: '2026-10-10T10:00:00Z',
    updatedAt: '2026-10-10T11:00:00Z',
    event: {
      id: 10,
      eventType: 'Wedding',
      eventDate: '2026-11-20',
      city: 'Mumbai',
      guestCount: 150,
      cuisine: 'North Indian',
      mealType: 'Vegetarian',
      maxBudget: 120000,
    },
  },
  {
    id: 102,
    customerId: 3,
    customerName: 'Asha Rao',
    catererId: 6,
    catererBusinessName: 'Gourmet Kitchen',
    status: 'CLOSED',
    message: 'Corporate lunch inquiry',
    createdAt: '2026-10-08T09:00:00Z',
    updatedAt: '2026-10-09T14:00:00Z',
    event: {
      id: 11,
      eventType: 'Corporate',
      eventDate: '2026-12-05',
      city: 'Pune',
      guestCount: 80,
      cuisine: 'South Indian',
      mealType: 'Vegetarian',
      maxBudget: 60000,
    },
  },
];

const MOCK_ENQUIRY_DETAIL: EnquiryDetail = {
  id: 101,
  customerId: 3,
  customerName: 'Asha Rao',
  catererId: 5,
  catererBusinessName: 'Royal Feast Caterers',
  status: 'QUOTED',
  message: 'Please provide catering for our wedding celebration.',
  createdAt: '2026-10-10T10:00:00Z',
  updatedAt: '2026-10-10T11:00:00Z',
  event: {
    id: 10,
    eventType: 'Wedding',
    eventDate: '2026-11-20',
    city: 'Mumbai',
    guestCount: 150,
    cuisine: 'North Indian',
    mealType: 'Vegetarian',
    maxBudget: 120000,
  },
  quotations: [
    {
      id: 201,
      enquiryId: 101,
      priceTotal: 105000,
      guestCount: 150,
      menuDetails: 'Welcome drinks, 3 starters, 4 main courses, 2 desserts.',
      inclusions: 'Buffet setup, premium crockery, service staff.',
      exclusions: 'Alcohol, live counters.',
      additionalCharges: null,
      validUntil: '2026-11-10T23:59:59Z',
      status: 'SENT',
      revisesId: null,
      createdAt: '2026-10-10T11:00:00Z',
      isCurrent: true,
    },
  ],
  agreement: null,
  notes: [
    {
      id: 1,
      enquiryId: 101,
      authorId: 3,
      authorName: 'Asha Rao',
      body: 'Can we include dessert options?',
      createdAt: '2026-10-10T10:30:00Z',
    },
  ],
};

const MOCK_AGREEMENTS: AgreementDto[] = [
  {
    id: 301,
    enquiryId: 101,
    quotationId: 201,
    customerId: 3,
    catererId: 5,
    finalPrice: 105000,
    status: 'ACCEPTED',
    cancelReason: null,
    createdAt: '2026-10-11T12:00:00Z',
    updatedAt: '2026-10-11T12:00:00Z',
  },
];

describe('Workflow: Enquiries List Page', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders enquiries for signed-in customer with filter tabs', async () => {
    signedInAs(CUSTOMER, [
      ['/api/enquiries', () => jsonResponse(200, { data: MOCK_ENQUIRIES_CUSTOMER })],
    ]);

    renderAt('/enquiries');

    const royalLinks = await screen.findAllByText('Royal Feast Caterers');
    expect(royalLinks.length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Gourmet Kitchen').length).toBeGreaterThanOrEqual(1);

    // Test filter tab: "Open" tab hides CLOSED enquiry
    const openTab = screen.getByRole('tab', { name: /Open/i });
    fireEvent.click(openTab);

    expect(screen.getAllByText('Royal Feast Caterers').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('Gourmet Kitchen')).not.toBeInTheDocument();
  });

  it('filters enquiries using the search input (P7 enhancement)', async () => {
    signedInAs(CUSTOMER, [
      ['/api/enquiries', () => jsonResponse(200, { data: MOCK_ENQUIRIES_CUSTOMER })],
    ]);

    renderAt('/enquiries');

    await screen.findAllByText('Royal Feast Caterers');

    const searchInput = screen.getByLabelText(/Search enquiries/i);
    fireEvent.change(searchInput, { target: { value: 'Gourmet' } });

    expect(screen.getAllByText('Gourmet Kitchen').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('Royal Feast Caterers')).not.toBeInTheDocument();
  });

  it('displays empty state when there are no enquiries', async () => {
    signedInAs(CUSTOMER, [
      ['/api/enquiries', () => jsonResponse(200, { data: [] })],
    ]);

    renderAt('/enquiries');

    const emptyHeading = await screen.findByRole('heading', { level: 2, name: 'No Enquiries Found' });
    expect(emptyHeading).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View My Events' })).toHaveAttribute('href', '/events');
  });
});

describe('Workflow: Enquiry Detail Page', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders enquiry snapshot, latest quotation, and negotiation notes', async () => {
    signedInAs(CUSTOMER, [
      ['/api/enquiries/101', () => jsonResponse(200, { data: MOCK_ENQUIRY_DETAIL })],
    ]);

    renderAt('/enquiries/101');

    expect(await screen.findByRole('heading', { level: 1, name: 'Royal Feast Caterers' })).toBeInTheDocument();
    expect(screen.getByText('₹1,05,000')).toBeInTheDocument();
    expect(screen.getByText('Welcome drinks, 3 starters, 4 main courses, 2 desserts.')).toBeInTheDocument();
    expect(screen.getByText('Can we include dessert options?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Accept Quotation' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Decline Quotation' })).toBeInTheDocument();

    // Verify P7 lifecycle stepper is rendered
    expect(screen.getByRole('navigation', { name: /Booking lifecycle/i })).toBeInTheDocument();
    expect(screen.getByText('Enquiry Received')).toBeInTheDocument();
    expect(screen.getByText('Quotation Prepared')).toBeInTheDocument();
    expect(screen.getByText('Confirmed Booking')).toBeInTheDocument();
  });

  it('allows customer to accept quotation with confirmation', async () => {
    let acceptCalled = false;
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    signedInAs(CUSTOMER, [
      ['/api/quotations/201/accept', () => {
        acceptCalled = true;
        return jsonResponse(200, { data: { agreementId: 301, quotationId: 201 } });
      }],
      ['/api/enquiries/101', () => jsonResponse(200, { data: MOCK_ENQUIRY_DETAIL })],
    ]);

    renderAt('/enquiries/101');

    const acceptBtn = await screen.findByRole('button', { name: 'Accept Quotation' });
    fireEvent.click(acceptBtn);

    await waitFor(() => {
      expect(acceptCalled).toBe(true);
    });
  });
});

describe('Workflow: Agreements Page', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders confirmed agreements with price and parties', async () => {
    signedInAs(CUSTOMER, [
      ['/api/agreements', () => jsonResponse(200, { data: MOCK_AGREEMENTS })],
    ]);

    renderAt('/agreements');

    expect(await screen.findByText('Agreement #301')).toBeInTheDocument();
    expect(screen.getByText('₹1,05,000')).toBeInTheDocument();
    expect(screen.getByText('ACCEPTED')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel Agreement' })).toBeInTheDocument();

    // Verify P7 filter tabs
    expect(screen.getByRole('tab', { name: 'All (1)' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Active (1)' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Cancelled (0)' })).toBeInTheDocument();

    // Clicking cancelled tab shows empty message
    fireEvent.click(screen.getByRole('tab', { name: 'Cancelled (0)' }));
    expect(screen.getByText('No cancelled agreements')).toBeInTheDocument();
  });

  it('shows empty state when no agreements exist', async () => {
    signedInAs(CUSTOMER, [
      ['/api/agreements', () => jsonResponse(200, { data: [] })],
    ]);

    renderAt('/agreements');

    expect(await screen.findByRole('heading', { level: 2, name: 'No Agreements Yet' })).toBeInTheDocument();
  });
});
