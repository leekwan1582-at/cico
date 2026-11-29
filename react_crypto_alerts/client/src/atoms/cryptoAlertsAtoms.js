/**
 * @file Jotai Atomic State & Derived Read-Only Atoms
 * @description Centralized reactive state for the Crypto Daily Alerts & Market Intelligence SPA.
 * Every atom uses the `*Atom` suffix as required by AGENTS.md §3.3.
 * @module atoms/cryptoAlertsAtoms
 */

import { atom } from 'jotai';

const readStorageBool = (key, defaultVal = true) => {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return defaultVal;
    return raw !== 'false';
  } catch {
    return defaultVal;
  }
};

const readStorageString = (key, defaultVal) => {
  try {
    return localStorage.getItem(key) || defaultVal;
  } catch {
    return defaultVal;
  }
};

// ==========================================
// 1. Base Atoms
// ==========================================

/** Currently authenticated trader/admin user ({ id, username, email, role } | null) */
export const currentUserAtom = atom(null);

/** Initial authentication bootstrap loading flag */
export const authLoadingAtom = atom(true);

/** Watchlist assets array with D1 close, 24h % change, and portfolio holdings */
export const assetsAtom = atom([]);

/** Active exchanges array (OKX Singapore, Binance Global, etc.) */
export const exchangesAtom = atom([]);

/** Watchlist price & technical indicator alerts array */
export const alertsAtom = atom([]);

/** Recent alert audit events array */
export const recentEventsAtom = atom([]);

/** Traders list for filter dropdown (Admin view) */
export const usersListAtom = atom([]);

/** Last price synchronization source description */
export const lastSourceAtom = atom('OKX Singapore / Multi-Exchange Feed');

/** Currently selected asset ID for the ApexCharts candlestick chart */
export const selectedAssetIdAtom = atom(1);

/** Currently selected exchange ID for the ApexCharts candlestick chart */
export const selectedExchangeIdAtom = atom(1);

/** Active candlestick chart timeframe ('1h' | '4h' | '1d' | '1w') */
export const selectedTimeframeAtom = atom('1d');

/** Active chart lookback window in days (7 | 30 | 180) */
export const selectedDaysAtom = atom(30);

/** Alert currently loaded in AlertForm for editing or 200W SMA Buy Option pre-fill */
export const editingAlertAtom = atom(null);

/** Alerts table filter criteria ({ userId: string, status: string, search: string }) */
export const filtersAtom = atom({
  userId: '',
  status: 'all',
  search: '',
});

/** Real-time Server-Sent Events (SSE) Live Sync enabled flag */
export const liveSyncEnabledAtom = atom(readStorageBool('crypto_alerts_live_sync', true));

/** Real-time SSE connection status ('connected' | 'paused' | 'disconnected') */
export const sseStatusAtom = atom('disconnected');

/** Map of asset symbol/ID -> flash direction ('up' | 'down') for live price pulse animation */
export const priceFlashMapAtom = atom({});

/** Adaptive theme mode ('dark' | 'light' | 'auto') */
export const themeAtom = atom(readStorageString('theme', 'dark'));

/** Gunbot Quant (GQ) strategy definitions & parameter schemas */
export const strategiesCatalogAtom = atom([]);

/** User-saved Gunbot Quant strategy presets */
export const savedStrategiesAtom = atom([]);

/** Active backtest & strategy simulation configuration */
export const activeBacktestConfigAtom = atom({
  scope: 'SINGLE_PAIR',
  asset_id: 1,
  exchange_id: 1,
  timeframe: '1d',
  lookback_candles: 180,
  initial_capital: 10000,
  position_size_pct: 25,
  fee_pct: 0.1,
  slippage_pct: 0.05,
  strategy_code: 'SPOT_GRID_ADVANCED',
  take_profit_pct: 6.0,
  stop_loss_pct: 3.5,
  trailing_stop_pct: 0,
  params: {
    grid_step_pct: 2.0,
    max_buy_count: 5,
    dca_multiplier: 1.25,
  },
});

/** Latest single-strategy or batch-watchlist simulation output */
export const backtestResultAtom = atom(null);

/** Side-by-side multi-strategy comparison results on identical candles & capital */
export const comparisonResultsAtom = atom([]);

// ==========================================
// 2. Derived Read-Only Atoms
// ==========================================

/**
 * Filters `alertsAtom` by `filtersAtom` (`userId`, `status` = 'all'|'active'|'triggered', and `search` query).
 */
export const filteredAlertsAtom = atom((get) => {
  const alerts = get(alertsAtom) || [];
  const filters = get(filtersAtom) || { userId: '', status: 'all', search: '' };
  const searchLower = (filters.search || '').trim().toLowerCase();

  return alerts.filter((alert) => {
    // 1. Filter by User ID (if specified)
    if (filters.userId !== '' && filters.userId !== null && filters.userId !== undefined) {
      if (String(alert.user_id) !== String(filters.userId)) {
        return false;
      }
    }

    // 2. Filter by Trigger Status
    const isTriggered = Boolean(alert.is_triggered);
    if (filters.status === 'active' && isTriggered) {
      return false;
    }
    if (filters.status === 'triggered' && !isTriggered) {
      return false;
    }

    // 3. Filter by search query (symbol, asset name, exchange, condition, username)
    if (searchLower) {
      const symbolMatch = (alert.asset_symbol || '').toLowerCase().includes(searchLower);
      const nameMatch = (alert.asset_name || '').toLowerCase().includes(searchLower);
      const exchangeMatch = (alert.exchange_name || '').toLowerCase().includes(searchLower);
      const condMatch = (alert.condition_type || '').toLowerCase().includes(searchLower);
      const userMatch = (alert.username || '').toLowerCase().includes(searchLower);
      if (!symbolMatch && !nameMatch && !exchangeMatch && !condMatch && !userMatch) {
        return false;
      }
    }

    return true;
  });
});

/**
 * Aggregates portfolio valuation, cost basis, and unrealised P/L across all watchlist assets in `assetsAtom`.
 */
export const portfolioSummaryAtom = atom((get) => {
  const assets = get(assetsAtom) || [];
  let totalValue = 0;
  let totalCost = 0;
  let hasHoldings = false;

  for (const asset of assets) {
    const currentPrice = parseFloat(asset.last_d1_close) || 0;
    const holdingQty =
      asset.holding_qty !== null && asset.holding_qty !== undefined
        ? parseFloat(asset.holding_qty)
        : null;
    const avgCost =
      asset.avg_cost !== null && asset.avg_cost !== undefined
        ? parseFloat(asset.avg_cost)
        : null;

    if (holdingQty !== null && !Number.isNaN(holdingQty) && holdingQty > 0) {
      hasHoldings = true;
      totalValue += holdingQty * currentPrice;
      if (avgCost !== null && !Number.isNaN(avgCost) && avgCost > 0) {
        totalCost += holdingQty * avgCost;
      }
    }
  }

  const totalPl = totalValue - totalCost;
  const totalPlPct = totalCost > 0 ? ((totalValue - totalCost) / totalCost) * 100 : 0;

  return {
    totalValue,
    totalCost,
    totalPl,
    totalPlPct,
    hasHoldings,
  };
});

/**
 * Computes top-level KPI metrics (`totalPairs`, `activeAlertsCount`, `triggeredAlertsCount`)
 * from `assetsAtom` and `alertsAtom`.
 */
export const kpiMetricsAtom = atom((get) => {
  const assets = get(assetsAtom) || [];
  const alerts = get(alertsAtom) || [];

  let activeAlertsCount = 0;
  let triggeredAlertsCount = 0;

  for (const alert of alerts) {
    if (alert.is_triggered) {
      triggeredAlertsCount += 1;
    } else {
      activeAlertsCount += 1;
    }
  }

  return {
    totalPairs: assets.length,
    totalAlertsCount: alerts.length,
    activeAlertsCount,
    triggeredAlertsCount,
  };
});
