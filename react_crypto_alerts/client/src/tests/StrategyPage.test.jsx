import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import Swal from 'sweetalert2';
import StrategyPage from '../pages/StrategyPage.jsx';
import {
  currentUserAtom,
  activeBacktestConfigAtom,
} from '../atoms/cryptoAlertsAtoms.js';
import * as api from '../api/cryptoAlertsApi.js';

vi.mock('sweetalert2', () => ({
  default: {
    fire: vi.fn(),
  },
}));

vi.mock('../api/cryptoAlertsApi.js', async () => {
  const actual = await vi.importActual('../api/cryptoAlertsApi.js');
  return {
    ...actual,
    fetchStrategies: vi.fn(),
    fetchStrategyById: vi.fn(),
    createStrategy: vi.fn(),
    updateStrategy: vi.fn(),
    patchStrategy: vi.fn(),
    deleteStrategy: vi.fn(),
  };
});

describe('Phase 2 – /strategy Single-Resource CRUD UI', () => {
  let store;

  beforeEach(() => {
    vi.clearAllMocks();
    Swal.fire.mockResolvedValue({ isConfirmed: true });
    store = createStore();
    store.set(currentUserAtom, { id: 1, username: 'leekwan', role: 'ADMIN' });

    api.fetchStrategies.mockResolvedValue({
      success: true,
      strategies: [
        {
          id: 12,
          name: 'ETH SpotGrid Range',
          strategy_code: 'SPOT_GRID_ADVANCED',
          timeframe: '4h',
          params: { grid_step_pct: 1.8, max_buy_count: 5, dca_multiplier: 1.25 },
          is_default: false,
        },
        {
          id: 18,
          name: 'BTC Intraday Scalper',
          strategy_code: 'RSI_BOLLINGER_SCALPER',
          timeframe: '15m',
          params: { rsi_period: 14 },
          is_default: true,
        },
      ],
    });
    api.createStrategy.mockResolvedValue({
      success: true,
      strategy: {
        id: 15,
        name: 'BTC SuperTrend 1D',
        strategy_code: 'SUPERTREND_150_EMA',
        timeframe: '1d',
        params: { atr_period: 10, atr_multiplier: 3.0, ema_filter_period: 150 },
        is_default: false,
      },
    });
    api.updateStrategy.mockResolvedValue({
      success: true,
      strategy: {
        id: 12,
        name: 'ETH SpotGrid Updated',
        strategy_code: 'SPOT_GRID_ADVANCED',
        timeframe: '4h',
        params: { grid_step_pct: 1.8, max_buy_count: 5, dca_multiplier: 1.25 },
        is_default: false,
      },
    });
    api.patchStrategy.mockResolvedValue({ success: true });
    api.deleteStrategy.mockResolvedValue({ success: true });
  });

  it('loads saved strategies, creates a new strategy, and launches it in Backtest Lab', async () => {
    const { hook } = memoryLocation({ path: '/strategy' });

    render(
      <Provider store={store}>
        <Router hook={hook}>
          <StrategyPage />
        </Router>
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('ETH SpotGrid Range')).toBeInTheDocument();
      expect(screen.getByText('BTC Intraday Scalper')).toBeInTheDocument();
    });

    // Status pill starts as New Draft
    expect(screen.getByText('New Draft')).toBeInTheDocument();

    // Create a new strategy
    fireEvent.change(screen.getByLabelText(/Strategy Name/i), {
      target: { value: 'BTC SuperTrend 1D' },
    });
    fireEvent.change(screen.getByLabelText(/Gunbot Quant Strategy Code/i), {
      target: { value: 'SUPERTREND_150_EMA' },
    });
    fireEvent.click(screen.getByRole('button', { name: /➕ Create Strategy/i }));

    await waitFor(() => {
      expect(api.createStrategy).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'BTC SuperTrend 1D',
          strategy_code: 'SUPERTREND_150_EMA',
        })
      );
    });

    // Test in Backtest Lab updates activeBacktestConfigAtom
    fireEvent.click(screen.getByRole('button', { name: /🧪 Test in Backtest Lab/i }));
    expect(store.get(activeBacktestConfigAtom)).toEqual(
      expect.objectContaining({
        strategy_code: 'SUPERTREND_150_EMA',
      })
    );
  });

  it('edits an existing strategy via PUT, sets default via PATCH, and deletes via DELETE with confirmation', async () => {
    const { hook } = memoryLocation({ path: '/strategy' });

    render(
      <Provider store={store}>
        <Router hook={hook}>
          <StrategyPage />
        </Router>
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('ETH SpotGrid Range')).toBeInTheDocument();
    });

    // Set Default via PATCH
    fireEvent.click(screen.getByTitle(/Set as Default Strategy/i));
    await waitFor(() => {
      expect(api.patchStrategy).toHaveBeenCalledWith(12, { is_default: true });
    });

    // Edit id=12 via PUT (sorted 2nd because id=18 is newer)
    const editButtons = screen.getAllByRole('button', { name: /^Edit$/i });
    fireEvent.click(editButtons[1]);

    const saveBtn = screen.getByRole('button', { name: /💾 Update Strategy/i });
    expect(saveBtn).toBeDisabled();
    expect(screen.getByText('Saved')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Strategy Name/i), {
      target: { value: 'ETH SpotGrid Updated' },
    });
    expect(screen.getByText('Unsaved Changes')).toBeInTheDocument();
    expect(saveBtn).not.toBeDisabled();

    fireEvent.click(saveBtn);
    await waitFor(() => {
      expect(api.updateStrategy).toHaveBeenCalledWith(
        12,
        expect.objectContaining({ name: 'ETH SpotGrid Updated' })
      );
    });

    // Delete id=12 via DELETE (triggers SweetAlert2 confirmation)
    const deleteButtons = screen.getAllByRole('button', { name: /^Delete$/i });
    fireEvent.click(deleteButtons[1]);
    await waitFor(() => {
      expect(Swal.fire).toHaveBeenCalled();
      expect(api.deleteStrategy).toHaveBeenCalledWith(12);
    });
  });

  it('supports filter pills, Save as New Copy, Default delete warning, and dirty navigation guard', async () => {
    const { hook } = memoryLocation({ path: '/strategy' });

    render(
      <Provider store={store}>
        <Router hook={hook}>
          <StrategyPage />
        </Router>
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('ETH SpotGrid Range')).toBeInTheDocument();
      expect(screen.getByText('BTC Intraday Scalper')).toBeInTheDocument();
    });

    // Filter pill: 15m–1h hides 4h strategy
    fireEvent.click(screen.getByRole('button', { name: '15m–1h' }));
    expect(screen.queryByText('ETH SpotGrid Range')).not.toBeInTheDocument();
    expect(screen.getByText('BTC Intraday Scalper')).toBeInTheDocument();

    // Filter pill: All restores both
    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    expect(screen.getByText('ETH SpotGrid Range')).toBeInTheDocument();

    // Delete default strategy (id=18, sorted 1st) shows Default Strategy Warning in SweetAlert2
    const deleteButtons = screen.getAllByRole('button', { name: /^Delete$/i });
    Swal.fire.mockResolvedValueOnce({ isConfirmed: false });
    fireEvent.click(deleteButtons[0]);
    await waitFor(() => {
      expect(Swal.fire).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Delete Strategy Preset?',
          html: expect.stringContaining('Default Strategy Warning'),
        })
      );
    });
    expect(api.deleteStrategy).not.toHaveBeenCalled();

    // Edit strategy id=12 (sorted 2nd), make dirty, then test Save as New Copy
    fireEvent.click(screen.getAllByRole('button', { name: /^Edit$/i })[1]);
    fireEvent.change(screen.getByLabelText(/Strategy Name/i), {
      target: { value: 'ETH SpotGrid Dirty' },
    });

    // Attempting to click New Strategy while dirty triggers Unsaved Changes guard
    Swal.fire.mockResolvedValueOnce({ isConfirmed: false, isDenied: false });
    fireEvent.click(screen.getByRole('button', { name: /➕ New Strategy/i }));
    await waitFor(() => {
      expect(Swal.fire).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Unsaved Parameter Changes',
        })
      );
    });

    // Save as New Copy calls createStrategy
    fireEvent.click(screen.getByRole('button', { name: /Save as New Copy/i }));
    await waitFor(() => {
      expect(api.createStrategy).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'ETH SpotGrid Dirty (Copy)',
          is_default: false,
        })
      );
    });
  });
});
