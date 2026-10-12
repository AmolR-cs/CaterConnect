import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../src/router';
import { AuthProvider } from '../src/lib/auth-provider';
import type {
  AdminCatererListItem,
  AdminUserItem,
  PlatformStats,
} from '@caterconnect/shared';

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

const ADMIN_USER = { id: 99, role: 'ADMIN', email: 'admin@example.com', fullName: 'System Admin' };
const CUSTOMER_USER = { id: 1, role: 'CUSTOMER', email: 'riya@example.com', fullName: 'Riya Sharma' };

function signedInAsAdmin(routes: [prefix: string, handler: FetchHandler][]): ReturnType<typeof vi.fn> {
  return stubFetch((url, init) => {
    if (url.startsWith('/api/auth/me')) return jsonResponse(200, { data: { user: ADMIN_USER } });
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

const MOCK_STATS: PlatformStats = {
  users: { total: 10, customers: 7, caterers: 2, admins: 1 },
  events: { total: 5, drafts: 2, active: 3, archived: 0 },
  enquiries: { total: 8, sent: 2, viewed: 2, quoted: 3, closed: 1 },
  quotations: { total: 6, sent: 2, revised: 1, accepted: 2, declined: 1 },
  agreements: { total: 2, accepted: 2, cancelled: 0 },
  catererModeration: { total: 2, pendingReview: 1, approved: 1, suspended: 0 },
};

const MOCK_ADMIN_CATERERS: AdminCatererListItem[] = [
  {
    userId: 20,
    businessName: 'Royal Spice Caterers',
    ownerName: 'Sunil Rao',
    ownerEmail: 'sunil@example.com',
    ownerPhone: '9820011223',
    baseCity: 'Mumbai',
    capacityMin: 50,
    capacityMax: 500,
    priceMinPp: 350,
    priceMaxPp: 750,
    moderationStatus: 'PENDING_REVIEW',
    cuisines: ['North Indian', 'Chinese'],
    eventTypes: ['Wedding'],
    mealTypes: ['Vegetarian'],
    serviceAreas: ['Mumbai'],
    createdAt: '2026-10-10T10:00:00Z',
    updatedAt: '2026-10-10T10:00:00Z',
  },
];

const MOCK_ADMIN_USERS: AdminUserItem[] = [
  {
    id: 1,
    role: 'CUSTOMER',
    email: 'riya@example.com',
    fullName: 'Riya Sharma',
    phone: null,
    status: 'ACTIVE',
    createdAt: '2026-10-09T10:00:00Z',
  },
  {
    id: 99,
    role: 'ADMIN',
    email: 'admin@example.com',
    fullName: 'System Admin',
    phone: null,
    status: 'ACTIVE',
    createdAt: '2026-10-01T10:00:00Z',
  },
];

describe('Admin Moderation Dashboard', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders moderation queue and platform statistics for administrator', async () => {
    signedInAsAdmin([
      ['/api/admin/stats', () => jsonResponse(200, { data: MOCK_STATS })],
      ['/api/admin/caterers', () => jsonResponse(200, { data: MOCK_ADMIN_CATERERS })],
      ['/api/admin/users', () => jsonResponse(200, { data: MOCK_ADMIN_USERS })],
    ]);

    renderAt('/admin');

    expect(await screen.findByRole('heading', { level: 1, name: 'Moderation & System Management' })).toBeInTheDocument();
    expect(screen.getByText('Platform Administration')).toBeInTheDocument();
    expect(await screen.findByText('Royal Spice Caterers')).toBeInTheDocument();
    expect(screen.getByText('Sunil Rao')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeInTheDocument();
  });

  it('allows administrator to approve a pending caterer', async () => {
    let approveCalled = false;
    signedInAsAdmin([
      ['/api/admin/stats', () => jsonResponse(200, { data: MOCK_STATS })],
      ['/api/admin/caterers/20/approve', () => {
        approveCalled = true;
        return jsonResponse(200, { data: { ...MOCK_ADMIN_CATERERS[0], moderationStatus: 'APPROVED' } });
      }],
      ['/api/admin/caterers', () => jsonResponse(200, { data: MOCK_ADMIN_CATERERS })],
      ['/api/admin/users', () => jsonResponse(200, { data: MOCK_ADMIN_USERS })],
    ]);

    renderAt('/admin');

    const approveBtn = await screen.findByRole('button', { name: 'Approve' });
    fireEvent.click(approveBtn);

    await waitFor(() => {
      expect(approveCalled).toBe(true);
    });
  });

  it('forbids customer access to /admin and redirects away', async () => {
    stubFetch((url) => {
      if (url.startsWith('/api/auth/me')) return jsonResponse(200, { data: { user: CUSTOMER_USER } });
      return jsonResponse(403, { error: { message: 'Forbidden' } });
    });

    renderAt('/admin');

    // Customer is redirected to home page
    expect(await screen.findByRole('heading', { level: 1, name: /Find the Perfect Caterer/i })).toBeInTheDocument();
  });
});
