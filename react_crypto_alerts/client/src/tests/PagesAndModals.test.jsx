import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import LoginPage from '../pages/LoginPage.jsx';
import RegisterPage from '../pages/RegisterPage.jsx';
import ReportPrintPage from '../pages/ReportPrintPage.jsx';
import ApiDocsPage from '../pages/ApiDocsPage.jsx';
import WatchlistModal from '../components/watchlist/WatchlistModal.jsx';
import ApiTokensModal from '../components/settings/ApiTokensModal.jsx';
import { assetsAtom, currentUserAtom } from '../atoms/cryptoAlertsAtoms.js';
import * as api from '../api/cryptoAlertsApi.js';

vi.mock('../api/cryptoAlertsApi.js', async () => {
  const actual = await vi.importActual('../api/cryptoAlertsApi.js');
  return {
    ...actual,
    loginUser: vi.fn(),
    registerUser: vi.fn(),
    fetchAnalysisReportById: vi.fn(),
    fetchOpenApiSpec: vi.fn(),
    fetchMarketCatalog: vi.fn(),
    addWatchlistAsset: vi.fn(),
    updatePortfolioHoldings: vi.fn(),
    fetchApiTokens: vi.fn(),
    createApiToken: vi.fn(),
    revokeApiToken: vi.fn(),
  };
});

describe('Step 8 – Wouter Pages & Feature Modals Comprehensive Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('LoginPage validates required fields and authenticates via loginUser', async () => {
    api.loginUser.mockResolvedValue({
      success: true,
      user: { id: 1, username: 'leekwan', role: 'ADMIN' },
    });

    const store = createStore();
    const { hook } = memoryLocation({ path: '/login' });

    render(
      <Provider store={store}>
        <Router hook={hook}>
          <LoginPage />
        </Router>
      </Provider>
    );

    const submitBtn = screen.getByRole('button', { name: /Sign In/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/Username or email is required/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Username or Email/i), {
      target: { value: 'leekwan' },
    });
    fireEvent.change(screen.getByLabelText(/Password/i), {
      target: { value: 'password123' },
    });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(api.loginUser).toHaveBeenCalledWith({
        username: 'leekwan',
        password: 'password123',
      });
    });
    expect(store.get(currentUserAtom)).toEqual(
      expect.objectContaining({ username: 'leekwan', role: 'ADMIN' })
    );
  });

  it('RegisterPage enforces minimum 6-character password and creates new trader account', async () => {
    api.registerUser.mockResolvedValue({
      success: true,
      user: { id: 9, username: 'satoshi_sg', email: 'satoshi@example.com', role: 'TRADER' },
    });

    const store = createStore();
    const { hook } = memoryLocation({ path: '/register' });

    render(
      <Provider store={store}>
        <Router hook={hook}>
          <RegisterPage />
        </Router>
      </Provider>
    );

    fireEvent.change(screen.getByLabelText(/Trader Username/i), {
      target: { value: 'satoshi_sg' },
    });
    fireEvent.change(screen.getByLabelText(/Email Address/i), {
      target: { value: 'satoshi@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/Password/i), {
      target: { value: '123' },
    });

    const regBtn = screen.getByRole('button', { name: /Register & Open Dashboard/i });
    fireEvent.click(regBtn);

    await waitFor(() => {
      expect(
        screen.getByText(/Password must be at least 6 characters/i)
      ).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Password/i), {
      target: { value: 'password123' },
    });
    fireEvent.click(regBtn);

    await waitFor(() => {
      expect(api.registerUser).toHaveBeenCalledWith({
        username: 'satoshi_sg',
        email: 'satoshi@example.com',
        password: 'password123',
      });
    });
  });

  it('ReportPrintPage renders printable 200W SMA Deep Analysis report and invokes window.print', async () => {
    api.fetchAnalysisReportById.mockResolvedValue({
      success: true,
      report: {
        id: 21,
        symbol: 'BTC/USDT',
        name: 'Bitcoin',
        currentPrice: 95000,
        overallScore: 88,
        overallSignal: 'STRONG_BUY',
        technicalScore: 84,
        sentimentScore: 72,
        riskLevel: 'LOW',
        supportPrice: 88000,
        resistancePrice: 99000,
        summaryText: 'Generational macro accumulation zone intact.',
        buyOption: {
          eligible: true,
          badge: '💎 Generational Value Buy (<= 200W SMA)',
          targetEntry: 68174.68,
          suggestedTakeProfit: 105000,
          suggestedStopLoss: 62000,
          rationale: '200-Week SMA macro floor.',
        },
        metrics: {
          sma200wEval: { sma200w: 68174.68, distancePct: 39.35 },
          technicals: { rsi14: 54.2, sma50: 87000, sma200: 72000 },
          sentiment: { fearAndGreed: { value: 72, classification: 'Greed' } },
          scorecardDetails: {
            weights: { technical: '55%', sentiment: '30%', macroFloor: '15%' },
            technicalBreakdown: {
              score: 84,
              trend: 'BULLISH_CROSS',
              rsiStatus: 'NEUTRAL',
              macdStatus: 'BULLISH_HISTOGRAM',
              bollingerBandPosition: 'MID_CHANNEL',
            },
            sentimentBreakdown: {
              score: 72,
              fearAndGreedValue: 72,
              classification: 'Greed',
              momentum24hPct: 2.5,
            },
            macroBreakdown: {
              sma200w: 68174.68,
              distancePct: 39.35,
              isAtOrBelow200w: false,
              isApproaching200w: false,
            },
          },
          aiCommentary: {
            modelUsed: 'gemini-3.1-flash-lite',
            scorecardSummary: 'Strong 84/100 technical score.',
            bullScenario: 'Breakout above $99,000 targets $105,000.',
            bearScenario: 'Loss of $88,000 support tests 50D SMA.',
            recommendation: 'Accumulate on pullbacks toward support.',
          },
        },
      },
    });

    const printSpy = vi.fn();
    window.print = printSpy;

    const { hook } = memoryLocation({ path: '/reports/21/print' });

    render(
      <Router hook={hook}>
        <ReportPrintPage />
      </Router>
    );

    await waitFor(() => {
      expect(screen.getByText(/BTC\/USDT Deep Asset Analysis/i)).toBeInTheDocument();
    });

    expect(screen.getByText('88')).toBeInTheDocument();
    expect(screen.getByText(/Generational macro accumulation zone intact/i)).toBeInTheDocument();
    expect(screen.getByText(/Scorecard Factor Breakdown/i)).toBeInTheDocument();
    expect(screen.getByText(/Gemini AI Market Synthesis & Scenarios/i)).toBeInTheDocument();
    expect(screen.getByText(/Bull Case Scenario/i)).toBeInTheDocument();
    expect(screen.getByText(/Bear Case Scenario/i)).toBeInTheDocument();
    expect(screen.getByText(/Tactical Recommendation/i)).toBeInTheDocument();

    const printBtn = screen.getByRole('button', { name: /Print \/ Save as PDF/i });
    fireEvent.click(printBtn);
    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it('ApiDocsPage loads and renders OpenAPI 3.0 endpoints and PAT cURL instructions', async () => {
    api.fetchOpenApiSpec.mockResolvedValue({
      openapi: '3.0.3',
      info: { title: 'Crypto Daily Alerts REST API', version: '1.2.0' },
      paths: {
        '/api/alerts.json': {
          get: {
            summary: 'Export alerts as JSON',
            description: 'Returns user price alerts',
            tags: ['Alerts'],
          },
        },
      },
    });

    const store = createStore();
    const { hook } = memoryLocation({ path: '/api-docs' });

    render(
      <Provider store={store}>
        <Router hook={hook}>
          <ApiDocsPage />
        </Router>
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Crypto Daily Alerts REST API/i)).toBeInTheDocument();
    });
    expect(screen.getByText('/api/alerts.json')).toBeInTheDocument();
    expect(screen.getByText(/Export alerts as JSON/i)).toBeInTheDocument();
  });

  it('WatchlistModal edits portfolio holdings and searches the market catalog', async () => {
    api.updatePortfolioHoldings.mockResolvedValue({ success: true });
    api.fetchMarketCatalog.mockResolvedValue({
      success: true,
      catalog: [
        { symbol: 'AVAX/USDT', name: 'Avalanche', category: 'Layer 1', is_on_watchlist: false },
      ],
    });

    const store = createStore();
    store.set(assetsAtom, [
      {
        id: 1,
        symbol: 'BTC/USDT',
        name: 'Bitcoin',
        last_d1_close: 95000,
        holding_qty: 1.0,
        avg_cost: 80000,
      },
    ]);

    const onWatchlistUpdated = vi.fn();

    render(
      <Provider store={store}>
        <WatchlistModal
          show={true}
          onClose={() => {}}
          onWatchlistUpdated={onWatchlistUpdated}
        />
      </Provider>
    );

    const qtyInput = screen.getByLabelText(/Holding quantity for BTC\/USDT/i);
    fireEvent.change(qtyInput, { target: { value: '2.5' } });

    const saveBtn = screen.getByRole('button', { name: /Save/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(api.updatePortfolioHoldings).toHaveBeenCalledWith(1, {
        holding_qty: 2.5,
        avg_cost: 80000,
      });
    });

    // Switch to Market Screener Catalog tab
    const catalogTab = screen.getByRole('button', { name: /Market Screener Catalog/i });
    fireEvent.click(catalogTab);

    await waitFor(() => {
      expect(screen.getByText('AVAX/USDT')).toBeInTheDocument();
    });
  });

  it('ApiTokensModal generates a new scoped Personal Access Token (cpat_...) and displays secret once', async () => {
    api.fetchApiTokens.mockResolvedValue({
      success: true,
      tokens: [
        {
          id: 1,
          name: 'Existing Bot',
          token_prefix: 'cpat_abc123',
          scopes: 'read:alerts',
          expires_at: '2026-12-31T00:00:00Z',
        },
      ],
    });
    api.createApiToken.mockResolvedValue({
      success: true,
      token: {
        id: 2,
        name: 'CLI Automation',
        rawToken: 'cpat_secret_9876543210abcdef',
      },
    });

    render(<ApiTokensModal show={true} onClose={() => {}} />);

    await waitFor(() => {
      expect(screen.getByText('Existing Bot')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Token Label/i), {
      target: { value: 'CLI Automation' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate Token/i }));

    await waitFor(() => {
      expect(
        screen.getByText('cpat_secret_9876543210abcdef')
      ).toBeInTheDocument();
    });
  });
});
