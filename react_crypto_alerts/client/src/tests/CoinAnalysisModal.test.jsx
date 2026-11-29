import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import CoinAnalysisModal from '../components/analysis/CoinAnalysisModal.jsx';
import { editingAlertAtom } from '../atoms/cryptoAlertsAtoms.js';
import * as api from '../api/cryptoAlertsApi.js';

vi.mock('../api/cryptoAlertsApi.js', async () => {
  const actual = await vi.importActual('../api/cryptoAlertsApi.js');
  return {
    ...actual,
    runCoinDeepAnalysis: vi.fn(),
  };
});

describe('CoinAnalysisModal Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('displays 200W SMA Generational Value Buy Option, indicator metrics, and sets editingAlertAtom on 1-click Buy Alert', async () => {
    api.runCoinDeepAnalysis.mockResolvedValue({
      success: true,
      report: {
        id: 15,
        assetId: 1,
        symbol: 'BTC/USDT',
        name: 'Bitcoin',
        currentPrice: 89000,
        overallScore: 86,
        overallSignal: 'STRONG_BUY',
        technicalScore: 82,
        sentimentScore: 68,
        riskLevel: 'LOW',
        supportPrice: 84000,
        resistancePrice: 95000,
        summaryText: 'Strong macro accumulation floor above 200W SMA.',
        buyOption: {
          eligible: true,
          badge: '💎 Generational Value Buy (<= 200W SMA)',
          targetEntry: 68174.68,
          suggestedTakeProfit: 98000,
          suggestedStopLoss: 62000,
          rationale: '200-Week SMA has historically marked cycle bottoms.',
        },
        metrics: {
          technicals: {
            rsi14: 48.5,
            sma50: 84200,
            sma200: 71500,
            macd: { histogram: 125.4 },
          },
          sma200wEval: {
            sma200w: 68174.68,
            distancePct: 30.55,
          },
          sentiment: {
            fearAndGreed: { value: 68, classification: 'Greed' },
          },
        },
      },
    });

    const store = createStore();
    const onClose = vi.fn();

    render(
      <Provider store={store}>
        <CoinAnalysisModal
          show={true}
          asset={{ id: 1, symbol: 'BTC/USDT', name: 'Bitcoin' }}
          exchangeId={1}
          onClose={onClose}
        />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('86/100')).toBeInTheDocument();
    });

    expect(screen.getByText(/Generational Value Buy/i)).toBeInTheDocument();
    expect(screen.getByText(/Strong macro accumulation floor/i)).toBeInTheDocument();

    const buyAlertBtn = screen.getByRole('button', {
      name: /Buy Alert at 200W SMA/i,
    });
    fireEvent.click(buyAlertBtn);

    const prefilled = store.get(editingAlertAtom);
    expect(prefilled).toEqual(
      expect.objectContaining({
        isPrefill: true,
        asset_id: 1,
        condition_type: 'BELOW',
        target_price: 68174.68,
      })
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('displays explicit data deficit reasons when <200 weekly or <200 daily candles exist', async () => {
    api.runCoinDeepAnalysis.mockResolvedValue({
      success: true,
      report: {
        id: 16,
        assetId: 3,
        symbol: 'NEW/USDT',
        name: 'New Token',
        overallScore: 52,
        overallSignal: 'NEUTRAL',
        technicalScore: 50,
        sentimentScore: 55,
        riskLevel: 'MEDIUM',
        summaryText: 'Limited candle history.',
        metrics: {
          technicals: {
            rsi14: 50,
            sma50: 1.25,
            sma200: null,
            reasons: {
              sma200d: 'Need 200 daily candles (have 90)',
            },
          },
          sma200wEval: {
            sma200w: null,
            reason: 'Insufficient history: 14/200 weekly candles',
          },
          sentiment: {},
        },
      },
    });

    const store = createStore();

    render(
      <Provider store={store}>
        <CoinAnalysisModal
          show={true}
          asset={{ id: 3, symbol: 'NEW/USDT', name: 'New Token' }}
          exchangeId={1}
          onClose={() => {}}
        />
      </Provider>
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Insufficient history: 14\/200 weekly candles/i)
      ).toBeInTheDocument();
    });
    expect(screen.getByText(/Need 200 daily candles \(have 90\)/i)).toBeInTheDocument();
  });
});
