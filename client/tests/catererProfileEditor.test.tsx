import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../src/router';
import { AuthProvider } from '../src/lib/auth-provider';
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

const CATERER_USER = {
  id: 2,
  role: 'CATERER',
  email: 'arjun@kitchen.test',
  fullName: 'Arjun Mehta',
};

const CUSTOMER_USER = {
  id: 1,
  role: 'CUSTOMER',
  email: 'riya@example.com',
  fullName: 'Riya Sharma',
};

const MOCK_PROFILE: OwnCatererProfile = {
  id: 2,
  businessName: 'Royal Spice Caterers',
  tagline: 'Authentic royal banquets',
  intro: 'Serving traditional delicacies for over 15 years.',
  baseCity: 'Mumbai',
  serviceAreas: ['Mumbai', 'Pune'],
  cuisines: ['North Indian', 'Mughlai'],
  eventTypes: ['Wedding', 'Corporate Event'],
  mealTypes: ['Mixed', 'Vegetarian'],
  capacityMin: 100,
  capacityMax: 1000,
  priceMinPp: 600,
  priceMaxPp: 1500,
  advanceNoticeDays: 14,
  imagePath: '/uploads/caterers/sample.jpg',
  packages: [
    { name: 'Royal Gold', pricePerPlate: 850, highlights: ['Welcome drink', 'Live chaat'] },
  ],
  moderationStatus: 'PENDING_REVIEW',
  moderationReason: null,
  profileCompletion: 80,
  profileChecklist: [
    { key: 'tagline', label: 'Business tagline', completed: true, help: 'Short punchy tagline' },
    { key: 'intro', label: 'Introduction story', completed: true, help: 'Background and specialty' },
    { key: 'capacity', label: 'Guest capacity range', completed: true, help: 'Min/max guests' },
    { key: 'pricing', label: 'Price range per plate', completed: true, help: 'Min/max rates' },
    { key: 'serviceAreas', label: 'Service coverage areas', completed: true, help: 'Operating cities' },
    { key: 'cuisines', label: 'Supported cuisines', completed: true, help: 'Culinary styles' },
    { key: 'advanceNotice', label: 'Advance booking notice', completed: true, help: 'Notice days' },
    { key: 'packages', label: 'Sample menus & packages', completed: true, help: 'Buffet or banquet packages' },
    { key: 'imagePath', label: 'Business / food cover photo', completed: true, help: 'Showcase cover photo' },
  ],
};

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('Business Profile Editor (/caterer/profile)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders business profile editor with all tabs, inputs, and checklist', async () => {
    stubFetch((url) => {
      if (url.startsWith('/api/auth/me')) {
        return jsonResponse(200, { data: { user: CATERER_USER } });
      }
      if (url.startsWith('/api/caterers/profile')) {
        return jsonResponse(200, { data: MOCK_PROFILE });
      }
      return jsonResponse(404, { error: 'Not found' });
    });

    renderAt('/caterer/profile');

    expect(await screen.findByRole('heading', { level: 1, name: /Business Profile/i })).toBeInTheDocument();
    expect(screen.getByDisplayValue('Royal Spice Caterers')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Authentic royal banquets')).toBeInTheDocument();
    expect(screen.getByDisplayValue('100')).toBeInTheDocument();
    expect(screen.getByDisplayValue('1000')).toBeInTheDocument();
    expect(screen.getByDisplayValue('600')).toBeInTheDocument();
    expect(screen.getByDisplayValue('1500')).toBeInTheDocument();
    expect(screen.getByText(/Profile Completion: 80%/i)).toBeInTheDocument();
    expect(screen.getByText('5. Sample Menus & Packages')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Royal Gold')).toBeInTheDocument();
  });

  it('allows updating fields, adding a package, and saving successfully', async () => {
    let savedPayload: unknown = null;

    stubFetch((url, init) => {
      if (url.startsWith('/api/auth/me')) {
        return jsonResponse(200, { data: { user: CATERER_USER } });
      }
      if (url === '/api/caterers/profile' && init?.method === 'PUT') {
        savedPayload = JSON.parse(init.body as string);
        const updatedProfile = {
          ...MOCK_PROFILE,
          ...(savedPayload as Record<string, unknown>),
          profileCompletion: 100,
        };
        return jsonResponse(200, { data: updatedProfile });
      }
      if (url.startsWith('/api/caterers/profile')) {
        return jsonResponse(200, { data: MOCK_PROFILE });
      }
      return jsonResponse(404, { error: 'Not found' });
    });

    renderAt('/caterer/profile');

    const taglineInput = await screen.findByDisplayValue('Authentic royal banquets');
    fireEvent.change(taglineInput, { target: { value: 'Updated royal banquet flavours' } });

    // Add a package
    const addPackageBtn = screen.getByRole('button', { name: /Add Package/i });
    fireEvent.click(addPackageBtn);

    expect(screen.getByText('Package #2')).toBeInTheDocument();

    // Submit the form directly (JSDOM doesn't support button[form="id"] attribute)
    const form = document.getElementById('profile-form') as HTMLFormElement;
    expect(form).toBeTruthy();
    fireEvent.submit(form);

    await waitFor(() => {
      expect(screen.getByText(/Business profile saved successfully!/i)).toBeInTheDocument();
    });

    expect(savedPayload).toBeDefined();
    expect((savedPayload as { tagline: string }).tagline).toBe('Updated royal banquet flavours');
  });

  it('shows suspended banner and supports one-click resubmission', async () => {
    let resubmitted = false;
    const suspendedProfile: OwnCatererProfile = {
      ...MOCK_PROFILE,
      moderationStatus: 'SUSPENDED',
      moderationReason: 'Missing food safety certification.',
    };

    stubFetch((url, init) => {
      if (url.startsWith('/api/auth/me')) {
        return jsonResponse(200, { data: { user: CATERER_USER } });
      }
      if (url === '/api/caterers/profile/resubmit' && init?.method === 'POST') {
        resubmitted = true;
        return jsonResponse(200, {
          data: { ...suspendedProfile, moderationStatus: 'PENDING_REVIEW' },
        });
      }
      if (url.startsWith('/api/caterers/profile')) {
        return jsonResponse(200, { data: suspendedProfile });
      }
      return jsonResponse(404, { error: 'Not found' });
    });

    renderAt('/caterer/profile');

    expect(await screen.findByText(/Profile Suspended \/ Changes Requested/i)).toBeInTheDocument();
    expect(screen.getByText(/Missing food safety certification/i)).toBeInTheDocument();
    const resubmitBtn = screen.getByRole('button', { name: /Resubmit for Review/i });
    expect(resubmitBtn).toBeInTheDocument();

    fireEvent.click(resubmitBtn);

    await waitFor(() => {
      expect(resubmitted).toBe(true);
      expect(screen.getByText(/Your profile has been resubmitted for admin moderation review/i)).toBeInTheDocument();
    });
  });

  it('protects route from unauthorized customer users', async () => {
    stubFetch((url) => {
      if (url.startsWith('/api/auth/me')) {
        return jsonResponse(200, { data: { user: CUSTOMER_USER } });
      }
      return jsonResponse(200, { data: [] });
    });

    renderAt('/caterer/profile');

    // Customer role is bounced out of /caterer/profile
    await waitFor(() => {
      expect(screen.queryByText('Business Profile Editor')).not.toBeInTheDocument();
    });
  });
});
