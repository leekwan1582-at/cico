import { render, screen, waitFor } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';
import * as api from '../api/cryptoAlertsApi.js';

vi.mock('../api/cryptoAlertsApi.js', async () => {
  const actual = await vi.importActual('../api/cryptoAlertsApi.js');
  return {
    ...actual,
    fetchCurrentUser: vi.fn(),
    fetchDashboardData: vi.fn(),
  };
});

describe('App Wouter Routing & Session Bootstrap', () => {
  it('renders DashboardPage when session is authenticated', async () => {
    api.fetchCurrentUser.mockResolvedValue({
      success: true,
      user: { id: 1, username: 'leekwan', email: 'leekwan@example.com', role: 'ADMIN' },
    });
    api.fetchDashboardData.mockResolvedValue({
      success: true,
      currentUser: { id: 1, username: 'leekwan', role: 'ADMIN' },
      assets: [
        { id: 1, symbol: 'BTC/USDT', name: 'Bitcoin', last_d1_close: 95000, change_24h_pct: 2.5 },
      ],
      exchanges: [{ id: 1, display_name: 'OKX Singapore', ccxt_id: 'okx' }],
      alerts: [],
      recentEvents: [],
      users: [{ id: 1, username: 'leekwan' }],
    });

    const store = createStore();

    render(
      <Provider store={store}>
        <App />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Market Watchlist & Portfolio/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/CryptoAlert SG/i)).toBeInTheDocument();
  });
});
