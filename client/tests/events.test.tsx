import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../src/router';
import { AuthProvider } from '../src/lib/auth-provider';
import type { EventDto } from '../src/lib/events';
import type { EnquiryListItem } from '../src/lib/workflow';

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

function signedIn(handlers: Record<string, FetchHandler>): ReturnType<typeof vi.fn> {
  return stubFetch((url, init) => {
    if (url.startsWith('/api/auth/')) return jsonResponse(200, { data: { user: CUSTOMER } });
    if (url === '/api/me/workspaces') {
      return jsonResponse(200, {
        data: {
          current: 'CUSTOMER',
          available: [{ type: 'CUSTOMER', label: 'Customer Space', description: 'Browse and book' }],
        },
      });
    }
    const handler = handlers[url];
    if (!handler) throw new Error(`Unexpected fetch in test: ${url}`);
    return handler(url, init);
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

async function flushSessionCheck() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

function futureDate(daysAhead: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

const SAMPLE_EVENTS: EventDto[] = [
  {
    id: 101,
    eventType: 'Wedding',
    eventDate: futureDate(30),
    city: 'Mumbai',
    guestCount: 200,
    cuisine: 'North Indian',
    mealType: 'Vegetarian',
    maxBudget: 160000,
    additionalNotes: 'Need floral live chaat counter.',
    status: 'ACTIVE',
    isComplete: true,
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-02T10:00:00.000Z',
  },
  {
    id: 102,
    eventType: 'Birthday Party',
    eventDate: futureDate(15),
    city: 'Pune',
    guestCount: 50,
    cuisine: 'Continental',
    mealType: 'Non-Vegetarian',
    maxBudget: 25000,
    additionalNotes: null,
    status: 'DRAFT',
    isComplete: false,
    createdAt: '2026-10-05T10:00:00.000Z',
    updatedAt: '2026-10-05T10:00:00.000Z',
  },
];

const SAMPLE_ENQUIRIES: EnquiryListItem[] = [
  {
    id: 1,
    status: 'SENT',
    message: 'Hello, looking forward to discussing the menu.',
    createdAt: '2026-10-03T10:00:00.000Z',
    updatedAt: '2026-10-03T10:00:00.000Z',
    customerId: 3,
    customerName: 'Asha Rao',
    catererId: 10,
    catererBusinessName: 'Royal Feast',
    event: {
      id: 101,
      eventType: 'Wedding',
      eventDate: futureDate(30),
      city: 'Mumbai',
      guestCount: 200,
      cuisine: 'North Indian',
      mealType: 'Vegetarian',
      maxBudget: 160000,
    },
  },
  {
    id: 2,
    status: 'QUOTED',
    message: 'Can you provide Jain alternatives?',
    createdAt: '2026-10-04T10:00:00.000Z',
    updatedAt: '2026-10-04T10:00:00.000Z',
    customerId: 3,
    customerName: 'Asha Rao',
    catererId: 12,
    catererBusinessName: 'Spice Symphony',
    event: {
      id: 101,
      eventType: 'Wedding',
      eventDate: futureDate(30),
      city: 'Mumbai',
      guestCount: 200,
      cuisine: 'North Indian',
      mealType: 'Vegetarian',
      maxBudget: 160000,
    },
  },
];

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('EventsPage (Customer Event Planner)', () => {
  it('displays empty state when user has no events', async () => {
    signedIn({
      '/api/events': () => jsonResponse(200, { data: [] }),
      '/api/enquiries': () => jsonResponse(200, { data: [] }),
    });

    renderAt('/events');
    await flushSessionCheck();

    expect(await screen.findByRole('heading', { name: 'No events yet' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Create your first event' })).toHaveAttribute(
      'href',
      '/events/new'
    );
  });

  it('renders events with per-plate budget, cuisine/meal tags, countdown, and enquiry count', async () => {
    signedIn({
      '/api/events': () => jsonResponse(200, { data: SAMPLE_EVENTS }),
      '/api/enquiries': () => jsonResponse(200, { data: SAMPLE_ENQUIRIES }),
    });

    renderAt('/events');
    await flushSessionCheck();

    // Verify Wedding event details
    expect(await screen.findByRole('heading', { name: 'Wedding' })).toBeInTheDocument();
    expect(screen.getByText('Submitted')).toBeInTheDocument();
    // 160000 / 200 = 800 per plate
    expect(screen.getByText(/₹1,60,000 \(~₹800\/plate\)/)).toBeInTheDocument();
    expect(screen.getByText('North Indian')).toBeInTheDocument();
    expect(screen.getByText('Vegetarian')).toBeInTheDocument();
    expect(screen.getByText(/In 30 days/)).toBeInTheDocument();
    expect(screen.getByText('“Need floral live chaat counter.”')).toBeInTheDocument();

    // Enquiry count badge linking to /enquiries
    const enquiryBadge = screen.getByRole('link', { name: /2 enquiries sent/ });
    expect(enquiryBadge).toHaveAttribute('href', '/enquiries');

    // CTAs for Active event
    expect(screen.getByRole('link', { name: 'View matches' })).toHaveAttribute(
      'href',
      '/events/101/results'
    );
    expect(screen.getByRole('link', { name: 'Revise' })).toHaveAttribute(
      'href',
      '/events/101/edit'
    );

    // Verify Birthday Party draft event
    expect(screen.getByRole('heading', { name: 'Birthday Party' })).toBeInTheDocument();
    expect(screen.getByText('Draft')).toBeInTheDocument();
    // 25000 / 50 = 500 per plate
    expect(screen.getByText(/₹25,000 \(~₹500\/plate\)/)).toBeInTheDocument();
    expect(screen.getByText('Continental')).toBeInTheDocument();
    expect(screen.getByText('Non-Vegetarian')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Resume draft' })).toHaveAttribute(
      'href',
      '/events/102/edit'
    );
  });

  it('handles delete confirmation flow', async () => {
    let deletedId: number | null = null;
    signedIn({
      '/api/events': () => jsonResponse(200, { data: [SAMPLE_EVENTS[0]] }),
      '/api/enquiries': () => jsonResponse(200, { data: [] }),
      '/api/events/101': (_url, init) => {
        if (init?.method === 'DELETE') {
          deletedId = 101;
          return jsonResponse(200, { data: { id: 101 } });
        }
        return jsonResponse(404, {});
      },
    });

    renderAt('/events');
    await flushSessionCheck();

    expect(await screen.findByRole('heading', { name: 'Wedding' })).toBeInTheDocument();

    // Click delete
    fireEvent.click(screen.getByRole('button', { name: 'Delete Wedding' }));
    expect(
      screen.getByText('Delete this event? This cannot be undone.')
    ).toBeInTheDocument();

    // Confirm delete
    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete' }));

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });

    expect(deletedId).toBe(101);
  });
});
