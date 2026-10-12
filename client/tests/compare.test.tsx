import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ScoreFactors } from '@caterconnect/shared';

import { MAX_COMPARE } from '../src/features/results/compareRows';
import { AuthProvider } from '../src/lib/auth-provider';
import type { EventDto, RecommendationItem, RecommendationResult } from '../src/lib/events';
import { AppRoutes } from '../src/router';

type FetchHandler = (url: string) => Response;

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const CUSTOMER = { id: 3, role: 'CUSTOMER', email: 'asha@example.com', fullName: 'Asha Rao' };

/** The results route is customer-only, so every comparison test starts from a signed-in session. */
function signedInCustomer(routes: [prefix: string, handler: FetchHandler][]): void {
  const fetchMock = vi.fn((input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (url.startsWith('/api/auth/')) {
      return Promise.resolve(jsonResponse(200, { data: { user: CUSTOMER } }));
    }
    const match = routes.find(([prefix]) => url.startsWith(prefix));
    if (!match) throw new Error(`Unexpected fetch in test: ${url}`);
    return Promise.resolve(match[1](url));
  });
  vi.stubGlobal('fetch', fetchMock);
}

function renderResults(): void {
  render(
    <MemoryRouter initialEntries={['/events/7/results']}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

/** jsdom cannot evaluate media queries, so the responsive contract is asserted on the wrappers. */
function parentOf(element: HTMLElement, description: string): HTMLElement {
  const parent = element.parentElement;
  if (parent === null) throw new Error(`No ${description}`);
  return parent;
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

const FACTORS: ScoreFactors = {
  budgetFit: 24,
  location: 15,
  cuisineVersatility: 12,
  eventTypeFocus: 10,
  capacityFit: 10,
  mealTypeFocus: 8,
  profileCompleteness: 3,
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
  factors: FACTORS,
  reasons: ['Serves events in Pune', 'Offers North Indian catering', 'Can host 150 guests'],
};

const ITEM_B: RecommendationItem = {
  ...ITEM_A,
  catererId: 12,
  businessName: 'Green Leaf Kitchen',
  baseCity: 'Mumbai',
  score: 74,
  factors: { ...FACTORS, budgetFit: 18, profileCompleteness: 6 },
  reasons: ['Serves events in Pune', 'Offers North Indian catering'],
};

const ITEM_C: RecommendationItem = { ...ITEM_A, catererId: 13, businessName: 'Saffron Story', score: 68 };
const ITEM_D: RecommendationItem = {
  ...ITEM_A,
  catererId: 14,
  businessName: 'Coastal Spice Co.',
  score: 61,
};

/** A caterer who has published almost nothing — every gap must be stated, never invented. */
const SPARSE_ITEM: RecommendationItem = {
  ...ITEM_A,
  catererId: 15,
  businessName: 'Bare Bones Kitchen',
  tagline: null,
  serviceAreas: [],
  eventTypes: [],
  mealTypes: [],
  priceMinPp: null,
  priceMaxPp: null,
  advanceNoticeDays: null,
  score: 41,
  factors: { ...FACTORS, budgetFit: 0, profileCompleteness: 1 },
  reasons: [],
};

const NO_FAILURES = {
  serviceArea: 0,
  eventType: 0,
  capacity: 0,
  cuisine: 0,
  mealType: 0,
  notice: 0,
};

function stubResults(items: RecommendationItem[]): void {
  const result: RecommendationResult = {
    event: EVENT,
    totalApproved: items.length,
    totalEligible: items.length,
    filtersFailed: NO_FAILURES,
    results: items,
  };
  signedInCustomer([
    ['/api/events/7/recommendations', () => jsonResponse(200, { data: result })],
  ]);
}

function compareCheckbox(businessName: string): HTMLElement {
  return screen.getByRole('checkbox', { name: `Compare ${businessName}` });
}

async function openComparison(businessNames: string[]): Promise<HTMLElement> {
  await screen.findByRole('heading', { name: 'Your matches' });
  for (const businessName of businessNames) {
    fireEvent.click(compareCheckbox(businessName));
  }
  const compareButton = screen.getByRole('button', { name: 'Compare' });
  compareButton.focus();
  fireEvent.click(compareButton);
  return screen.findByRole('dialog', {
    name: `Comparing ${businessNames.length} caterer${businessNames.length === 1 ? '' : 's'}`,
  });
}

/** One attribute row of the desktop comparison table. */
function comparisonRow(dialog: HTMLElement, label: string): HTMLElement {
  const table = within(dialog).getByRole('table');
  const header = within(table).getByRole('rowheader', { name: label });
  const row = header.parentElement;
  if (row === null) throw new Error(`No comparison row labelled "${label}"`);
  return row;
}

function backdropOf(dialog: HTMLElement): HTMLElement {
  const backdrop = dialog.parentElement?.firstElementChild;
  if (!(backdrop instanceof HTMLElement)) throw new Error('Comparison dialog has no backdrop');
  return backdrop;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Caterer comparison', () => {
  it('keeps the compare action disabled until two caterers are selected', async () => {
    stubResults([ITEM_A, ITEM_B]);
    renderResults();

    await screen.findByRole('heading', { name: 'Your matches' });
    expect(screen.queryByRole('button', { name: 'Compare' })).not.toBeInTheDocument();

    fireEvent.click(compareCheckbox(ITEM_A.businessName));

    const status = screen.getByText(/selected/);
    expect(status).toHaveTextContent(
      `1 of ${MAX_COMPARE} selected — choose at least two to compare`
    );
    expect(screen.getByRole('button', { name: 'Compare' })).toBeDisabled();

    fireEvent.click(compareCheckbox(ITEM_B.businessName));

    expect(status).toHaveTextContent(`2 of ${MAX_COMPARE} selected`);
    expect(screen.getByRole('button', { name: 'Compare' })).toBeEnabled();
  });

  it('stops at three selections and frees a slot when one is removed', async () => {
    stubResults([ITEM_A, ITEM_B, ITEM_C, ITEM_D]);
    renderResults();

    await screen.findByRole('heading', { name: 'Your matches' });
    fireEvent.click(compareCheckbox(ITEM_A.businessName));
    fireEvent.click(compareCheckbox(ITEM_B.businessName));
    fireEvent.click(compareCheckbox(ITEM_C.businessName));

    expect(compareCheckbox(ITEM_D.businessName)).toBeDisabled();
    expect(screen.getByText(/selected/)).toHaveTextContent(
      `${MAX_COMPARE} of ${MAX_COMPARE} selected — remove one to choose a different caterer`
    );

    fireEvent.click(compareCheckbox(ITEM_A.businessName));

    expect(compareCheckbox(ITEM_D.businessName)).toBeEnabled();
    expect(screen.getByText(/selected/)).toHaveTextContent(
      `2 of ${MAX_COMPARE} selected`
    );
  });

  it('compares caterers using the scores and reasons the engine returned', async () => {
    stubResults([ITEM_A, ITEM_B]);
    renderResults();

    const dialog = await openComparison([ITEM_A.businessName, ITEM_B.businessName]);

    expect(within(dialog).getByRole('link', { name: ITEM_A.businessName })).toHaveAttribute(
      'href',
      '/caterers/11'
    );
    expect(within(dialog).getByRole('link', { name: ITEM_B.businessName })).toHaveAttribute(
      'href',
      '/caterers/12'
    );

    const scores = comparisonRow(dialog, 'Match score');
    expect(within(scores).getByText(String(ITEM_A.score))).toBeInTheDocument();
    expect(within(scores).getByText(String(ITEM_B.score))).toBeInTheDocument();

    const reasons = comparisonRow(dialog, 'Why this match');
    expect(within(reasons).getAllByText('Serves events in Pune')).toHaveLength(2);
    expect(within(reasons).getByText('Can host 150 guests')).toBeInTheDocument();

    const breakdown = comparisonRow(dialog, 'Score breakdown');
    expect(within(breakdown).getAllByText('Budget fit')).toHaveLength(2);
    expect(within(breakdown).getByText(String(ITEM_A.factors.budgetFit))).toBeInTheDocument();
    expect(within(breakdown).getByText(String(ITEM_B.factors.budgetFit))).toBeInTheDocument();
    expect(within(breakdown).getByText(String(ITEM_B.factors.profileCompleteness))).toBeInTheDocument();
    expect(within(breakdown).getAllByText('out of 30 points')).toHaveLength(2);

    const leadTime = comparisonRow(dialog, 'Booking lead time');
    expect(within(leadTime).getAllByText("7 days' notice · 30 days until your event")).toHaveLength(2);
  });

  it('states what a caterer has not published instead of guessing', async () => {
    stubResults([ITEM_A, SPARSE_ITEM]);
    renderResults();

    const dialog = await openComparison([ITEM_A.businessName, SPARSE_ITEM.businessName]);

    expect(within(comparisonRow(dialog, 'Event types')).getAllByText('Not listed')).toHaveLength(1);
    expect(within(comparisonRow(dialog, 'Meal types')).getAllByText('Not listed')).toHaveLength(1);
    expect(within(comparisonRow(dialog, 'Service areas')).getAllByText('Not listed')).toHaveLength(1);
    expect(
      within(comparisonRow(dialog, 'Indicative price')).getByText('Price on request')
    ).toBeInTheDocument();
    expect(
      within(comparisonRow(dialog, 'Booking lead time')).getByText(/Lead time not listed/)
    ).toBeInTheDocument();
    expect(
      within(comparisonRow(dialog, 'Why this match')).getByText('No factor scored above zero')
    ).toBeInTheDocument();
  });

  it('shows a table on wide screens and one block per attribute on narrow screens', async () => {
    stubResults([ITEM_A, ITEM_B]);
    renderResults();

    const dialog = await openComparison([ITEM_A.businessName, ITEM_B.businessName]);

    const table = within(dialog).getByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(12);
    const tableWrapper = parentOf(table, 'comparison table wrapper');
    expect(tableWrapper).toHaveClass('hidden');
    expect(tableWrapper).toHaveClass('md:block');
    expect(
      within(table).getByText('Comparison of 2 caterers, attribute by attribute')
    ).toBeInTheDocument();

    const stacked = within(dialog).getAllByRole('region');
    expect(stacked).toHaveLength(11);
    expect(parentOf(stacked[0], 'stacked comparison container')).toHaveClass('md:hidden');
  });

  it('moves focus into the dialog, traps Tab, and closes on Escape', async () => {
    stubResults([ITEM_A, ITEM_B]);
    renderResults();

    const dialog = await openComparison([ITEM_A.businessName, ITEM_B.businessName]);
    const compareButton = screen.getByRole('button', { name: 'Compare' });
    const closeButton = within(dialog).getByRole('button', { name: 'Close comparison' });
    expect(closeButton).toHaveFocus();

    const links = within(dialog).getAllByRole('link');
    links[links.length - 1].focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(closeButton).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(compareButton).toHaveFocus();
    expect(document.body.style.overflow).toBe('');
  });

  it('closes when the backdrop is clicked', async () => {
    stubResults([ITEM_A, ITEM_B]);
    renderResults();

    const dialog = await openComparison([ITEM_A.businessName, ITEM_B.businessName]);
    fireEvent.click(backdropOf(dialog));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('clears the selection and hides the action bar', async () => {
    stubResults([ITEM_A, ITEM_B]);
    renderResults();

    await screen.findByRole('heading', { name: 'Your matches' });
    fireEvent.click(compareCheckbox(ITEM_A.businessName));
    expect(screen.getByRole('button', { name: 'Compare' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }));

    expect(screen.queryByRole('button', { name: 'Compare' })).not.toBeInTheDocument();
    expect(compareCheckbox(ITEM_A.businessName)).not.toBeChecked();
  });
});
