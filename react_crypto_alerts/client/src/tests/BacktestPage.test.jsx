import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import BacktestPage from '../pages/BacktestPage.jsx';
import {
  currentUserAtom,
  assetsAtom,
  exchangesAtom,
  editingAlertAtom,
} from '../atoms/cryptoAlertsAtoms.js';
import * as api from '../api/cryptoAlertsApi.js';

vi.mock('../api/cryptoAlertsApi.js', async () => {
  const actual = await vi.importActual('../api/cryptoAlertsApi.js');
  return {
    ...actual,
    fetchDashboardData: vi.fn(),
    fetchAssetChartData: vi.fn(),
    fetchSavedStrategies: vi.fn(),
    runBacktest: vi.fn(),
    compareBacktestStrategies: vi.fn(),
    saveStrategyPreset: vi.fn(),
  };
});

describe('Phase 0 – Gunbot Quant /backtest UI', () => {
  let store;

  beforeEach(() => {
    vi.clearAllMocks();
    store = createStore();
    store.set(currentUserAtom, { id: 1, username: 'leekwan', role: 'ADMIN' });
    store.set(assetsAtom, [
      { id: 1, symbol: 'BTC/USDT', name: 'Bitcoin', last_d1_close: 95000 },
      { id: 2, symbol: 'ETH/USDT', name: 'Ethereum', last_d1_close: 3200 },
    ]);
    store.set(exchangesAtom, [{ id: 1, display_name: 'OKX Singapore', ccxt_id: 'okx' }]);

    api.fetchSavedStrategies.mockRejectedValue(new Error('404'));
    api.runBacktest.mockRejectedValue(new Error('404'));
    api.compareBacktestStrategies.mockRejectedValue(new Error('404'));
    api.fetchAssetChartData.mockRejectedValue(new Error('offline'));
  });

  it('validates capital bounds and runs a Phase 0 simulation rendering 12 KPI cards & trades', async () => {
    const { hook } = memoryLocation({ path: '/backtest' });

    render(
      <Provider store={store}>
        <Router hook={hook}>
          <BacktestPage />
        </Router>
      </Provider>
    );

    expect(
      screen.getByText(/Gunbot Quant — Strategy & Backtesting Lab/i)
    ).toBeInTheDocument();

    // Test Formik + Yup validation
    const capitalInput = screen.getByLabelText(/Initial Capital/i);
    fireEvent.change(capitalInput, { target: { value: '50' } });
    fireEvent.click(screen.getByRole('button', { name: /▶️ Run Simulation/i }));

    await waitFor(() => {
      expect(screen.getByText(/Minimum initial capital is \$100/i)).toBeInTheDocument();
    });

    // Restore valid capital and run simulation
    fireEvent.change(capitalInput, { target: { value: '10000' } });
    fireEvent.click(screen.getByRole('button', { name: /▶️ Run Simulation/i }));

    await waitFor(() => {
      expect(screen.getByText(/Net Profit \/ ROI/i)).toBeInTheDocument();
    });

    expect(screen.getByText(/Buy & Hold \/ Alpha/i)).toBeInTheDocument();
    expect(screen.getByText(/Sharpe Ratio/i)).toBeInTheDocument();
    expect(screen.getByText(/Gunbot Agents — AI Strategy Review/i)).toBeInTheDocument();
    expect(screen.getByText(/Simulated Trade Fills/i)).toBeInTheDocument();
  });

  it('runs Multi-Strategy Comparison and deploys strategy to editingAlertAtom', async () => {
    const { hook } = memoryLocation({ path: '/backtest' });

    render(
      <Provider store={store}>
        <Router hook={hook}>
          <BacktestPage />
        </Router>
      </Provider>
    );

    // Switch to Multi-Strategy Comparison tab
    fireEvent.click(screen.getByRole('button', { name: /Multi-Strategy Comparison/i }));
    fireEvent.click(screen.getByRole('button', { name: /⚖️ Run Comparison/i }));

    await waitFor(() => {
      const table = screen.getByRole('table');
      expect(table).toHaveTextContent('#01/#02 SpotGrid + SpotGridAdvanced');
      expect(table).toHaveTextContent('#12/#42 SuperTrend + 150 EMA Breakout');
      expect(table).toHaveTextContent('#14 Bollinger Bands + RSI + ADX');
    });

    // Deploy as Live Alert
    fireEvent.click(screen.getByRole('button', { name: /Deploy as Live Alert/i }));
    expect(store.get(editingAlertAtom)).toEqual(
      expect.objectContaining({
        isPrefill: true,
        asset_id: 1,
      })
    );
  });
});
