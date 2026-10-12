import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import { AppRoutes } from '../src/router';
import { AuthProvider } from '../src/lib/auth-provider';

describe('App scaffold', () => {
  it('renders the landing page headline', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    // Flush AuthProvider's initial session check (fetch fails in tests) inside act().
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Find the Perfect Caterer for Every Occasion.'
    );
  });
});
