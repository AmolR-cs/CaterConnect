import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../src/router';
import { AuthProvider } from '../src/lib/auth-provider';
import type { EventDto } from '../src/lib/events';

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

function eventDto(overrides: Partial<EventDto> = {}): EventDto {
  return {
    id: 7,
    eventType: null,
    eventDate: null,
    city: null,
    guestCount: null,
    cuisine: null,
    mealType: null,
    maxBudget: null,
    additionalNotes: null,
    status: 'DRAFT',
    isComplete: false,
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-01T10:00:00.000Z',
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Event wizard', () => {
  it('blocks the first step until event type and date are chosen', async () => {
    const fetchMock = signedIn({});

    renderAt('/events/new');
    await flushSessionCheck();

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    expect(screen.getByText('Choose an event type.')).toBeInTheDocument();
    expect(screen.getByText('Choose your event date.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Event details' })).toBeInTheDocument();
    expect(fetchMock.mock.calls.every(([input]) => !String(input).includes('/api/events'))).toBe(
      true
    );
  });

  it('walks through all four steps and submits the event', async () => {
    const eventDate = futureDate(45);
    let createMethod: string | undefined;
    let createdPayload: unknown = null;
    const submitted = eventDto({
      id: 7,
      eventType: 'Wedding',
      eventDate,
      city: 'Pune',
      guestCount: 150,
      cuisine: 'North Indian',
      mealType: 'Vegetarian',
      maxBudget: 120000,
      additionalNotes: 'Rooftop venue',
      status: 'ACTIVE',
      isComplete: true,
    });

    signedIn({
      '/api/events': (_url, init) => {
        createMethod = init?.method;
        createdPayload = JSON.parse(String(init?.body ?? ''));
        return jsonResponse(201, { data: submitted });
      },
      '/api/events/7/recommendations': () =>
        jsonResponse(200, {
          data: {
            event: submitted,
            totalApproved: 0,
            totalEligible: 0,
            filtersFailed: {
              serviceArea: 0,
              eventType: 0,
              capacity: 0,
              cuisine: 0,
              mealType: 0,
              notice: 0,
            },
            results: [],
          },
        }),
    });

    renderAt('/events/new');
    await flushSessionCheck();

    fireEvent.change(screen.getByLabelText('Event type'), { target: { value: 'Wedding' } });
    fireEvent.change(screen.getByLabelText('Event date'), { target: { value: eventDate } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    fireEvent.change(screen.getByLabelText('Event city'), { target: { value: 'Pune' } });
    fireEvent.change(screen.getByLabelText('Number of guests'), { target: { value: '150' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    fireEvent.change(screen.getByLabelText('Cuisine'), { target: { value: 'North Indian' } });
    fireEvent.change(screen.getByLabelText('Meal preference'), { target: { value: 'Vegetarian' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    // Step four shows the budget fields alongside the live review summary.
    fireEvent.change(screen.getByLabelText('Maximum budget'), { target: { value: '120000' } });
    fireEvent.change(screen.getByLabelText(/Additional notes/), {
      target: { value: 'Rooftop venue' },
    });
    expect(screen.getByText('150 guests')).toBeInTheDocument();
    expect(screen.getByText('₹1,20,000')).toBeInTheDocument();

    // Going back and forward again keeps every value.
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByLabelText('Maximum budget')).toHaveValue(120000);

    fireEvent.click(screen.getByRole('button', { name: 'Submit event' }));

    expect(await screen.findByRole('heading', { name: 'Your matches' })).toBeInTheDocument();
    expect(createMethod).toBe('POST');
    expect(createdPayload).toEqual({
      eventType: 'Wedding',
      eventDate,
      city: 'Pune',
      guestCount: 150,
      cuisine: 'North Indian',
      mealType: 'Vegetarian',
      maxBudget: 120000,
      additionalNotes: 'Rooftop venue',
      status: 'ACTIVE',
    });
  });

  it('saves an incomplete draft and lands on the edit page with a notice', async () => {
    let createMethod: string | undefined;
    let createdPayload: unknown = null;
    const draft = eventDto({ id: 9 });

    signedIn({
      '/api/events': (_url, init) => {
        createMethod = init?.method;
        createdPayload = JSON.parse(String(init?.body ?? ''));
        return jsonResponse(201, { data: draft });
      },
      '/api/events/9': () => jsonResponse(200, { data: draft }),
    });

    renderAt('/events/new');
    await flushSessionCheck();

    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));

    expect(
      await screen.findByText(
        'Draft saved with the details filled in so far — finish the highlighted fields before submitting.'
      )
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Finish your event' })).toBeInTheDocument();

    expect(createMethod).toBe('POST');
    expect(createdPayload).toEqual({
      eventType: null,
      eventDate: null,
      city: null,
      guestCount: null,
      cuisine: null,
      mealType: null,
      maxBudget: null,
      additionalNotes: null,
      status: 'DRAFT',
    });
  });

  it('routes signed-out visitors to sign-in', async () => {
    stubFetch((url) => {
      if (url.startsWith('/api/auth/')) {
        return jsonResponse(401, {
          error: { code: 'UNAUTHENTICATED', message: 'Not signed in.' },
        });
      }
      throw new Error(`Unexpected fetch in test: ${url}`);
    });

    renderAt('/events/new');

    expect(
      await screen.findByRole('heading', { name: 'Sign in to CaterConnect' })
    ).toBeInTheDocument();
  });

  it('calculates live per-plate budget and applies quick budget presets in Step 3', async () => {
    const eventDate = futureDate(45);
    signedIn({});

    renderAt('/events/new');
    await flushSessionCheck();

    // Step 0: Event details
    fireEvent.change(screen.getByLabelText('Event type'), { target: { value: 'Anniversary' } });
    fireEvent.change(screen.getByLabelText('Event date'), { target: { value: eventDate } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    // Step 1: 100 guests in Bengaluru
    fireEvent.change(screen.getByLabelText('Event city'), { target: { value: 'Bengaluru' } });
    fireEvent.change(screen.getByLabelText('Number of guests'), { target: { value: '100' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    // Step 2: South Indian, Vegetarian
    fireEvent.change(screen.getByLabelText('Cuisine'), { target: { value: 'South Indian' } });
    fireEvent.change(screen.getByLabelText('Meal preference'), { target: { value: 'Vegetarian' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    // Step 3: Presets should appear for 100 guests
    expect(screen.getByText(/Quick estimate presets for 100 guests:/)).toBeInTheDocument();

    // Click standard preset button (₹550 * 100 = ₹55,000)
    const standardPresetBtn = screen.getByRole('button', {
      name: /Standard \(~₹550\/plate → ₹55,000\)/,
    });
    fireEvent.click(standardPresetBtn);

    const budgetInput = screen.getByLabelText('Maximum budget');
    expect(budgetInput).toHaveValue(55000);

    // Live per-plate breakdown should show ~₹550 / plate in both the calculation card and the review summary
    const perPlateElements = screen.getAllByText('~₹550 / plate');
    expect(perPlateElements.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/₹55,000 total across 100 guests/)).toBeInTheDocument();

    // Review Summary also includes Estimated per plate
    expect(screen.getByText('Estimated per plate')).toBeInTheDocument();
  });
});
