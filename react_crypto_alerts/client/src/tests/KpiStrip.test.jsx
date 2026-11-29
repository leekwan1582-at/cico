import { render, screen, fireEvent } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';
import KpiStrip from '../components/common/KpiStrip.jsx';
import { assetsAtom, alertsAtom } from '../atoms/cryptoAlertsAtoms.js';

describe('KpiStrip Component', () => {
  it('renders asset ticker cards, portfolio P/L summary, and triggers onAnalyzeAsset on 🔍 Analyze click', () => {
    const store = createStore();
    store.set(assetsAtom, [
      {
        id: 1,
        symbol: 'BTC/USDT',
        name: 'Bitcoin',
        last_d1_close: 95000,
        change_24h_pct: 4.5,
        is_pinned: true,
        sort_order: 1,
        holding_qty: 2.0,
        avg_cost: 80000,
        unrealised_pl: 30000,
        unrealised_pl_pct: 18.75,
      },
      {
        id: 2,
        symbol: 'ETH/USDT',
        name: 'Ethereum',
        last_d1_close: 3200,
        change_24h_pct: -1.25,
        is_pinned: false,
        sort_order: 2,
      },
    ]);
    store.set(alertsAtom, [
      { id: 1, is_triggered: false },
      { id: 2, is_triggered: true },
    ]);

    const onAnalyzeAsset = vi.fn();
    const onOpenWatchlist = vi.fn();

    render(
      <Provider store={store}>
        <KpiStrip onAnalyzeAsset={onAnalyzeAsset} onOpenWatchlist={onOpenWatchlist} />
      </Provider>
    );

    expect(screen.getByText('BTC/USDT')).toBeInTheDocument();
    expect(screen.getByText('ETH/USDT')).toBeInTheDocument();
    expect(screen.getByText('$95,000.00')).toBeInTheDocument();
    expect(screen.getByText('+4.50%')).toBeInTheDocument();
    expect(screen.getByText('-1.25%')).toBeInTheDocument();
    expect(screen.getByText(/Portfolio: \$190,000/i)).toBeInTheDocument();

    const analyzeBtns = screen.getAllByRole('button', { name: /Analyze/i });
    expect(analyzeBtns).toHaveLength(2);

    fireEvent.click(analyzeBtns[0]);
    expect(onAnalyzeAsset).toHaveBeenCalledTimes(1);
    expect(onAnalyzeAsset).toHaveBeenCalledWith(
      expect.objectContaining({ id: 1, symbol: 'BTC/USDT' })
    );
  });
});
