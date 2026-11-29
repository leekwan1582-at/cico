import { createStore } from 'jotai';
import { renderHook, act } from '@testing-library/react';
import { Provider } from 'jotai';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import {
  assetsAtom,
  alertsAtom,
  filtersAtom,
  filteredAlertsAtom,
  portfolioSummaryAtom,
  kpiMetricsAtom,
  liveSyncEnabledAtom,
  sseStatusAtom,
} from '../atoms/cryptoAlertsAtoms.js';
import { apiClient } from '../api/cryptoAlertsApi.js';
import useRealtimeStream from '../hooks/useRealtimeStream.js';

describe('Step 4 – Jotai Atoms, Axios API Client & SSE Live Sync Hook', () => {
  it('configures apiClient with baseURL /api and withCredentials: true', () => {
    expect(apiClient.defaults.baseURL).toBe('/api');
    expect(apiClient.defaults.withCredentials).toBe(true);
  });

  it('computes derived filteredAlertsAtom, portfolioSummaryAtom, and kpiMetricsAtom accurately', () => {
    const store = createStore();

    store.set(assetsAtom, [
      {
        id: 1,
        symbol: 'BTC/USDT',
        name: 'Bitcoin',
        last_d1_close: 90000,
        holding_qty: 1.5,
        avg_cost: 70000,
      },
      {
        id: 2,
        symbol: 'ETH/USDT',
        name: 'Ethereum',
        last_d1_close: 3000,
        holding_qty: null,
        avg_cost: null,
      },
    ]);

    store.set(alertsAtom, [
      {
        id: 10,
        user_id: 1,
        username: 'leekwan',
        asset_id: 1,
        asset_symbol: 'BTC/USDT',
        asset_name: 'Bitcoin',
        exchange_name: 'OKX Singapore',
        condition_type: 'ABOVE',
        target_price: 95000,
        is_triggered: false,
      },
      {
        id: 11,
        user_id: 2,
        username: 'trader_sg',
        asset_id: 2,
        asset_symbol: 'ETH/USDT',
        asset_name: 'Ethereum',
        exchange_name: 'Binance Global',
        condition_type: 'BELOW',
        target_price: 2800,
        is_triggered: true,
      },
    ]);

    // 1. KPI metrics
    const kpis = store.get(kpiMetricsAtom);
    expect(kpis.totalPairs).toBe(2);
    expect(kpis.activeAlertsCount).toBe(1);
    expect(kpis.triggeredAlertsCount).toBe(1);

    // 2. Portfolio summary: 1.5 BTC @ $90,000 = $135,000 value vs $70,000 cost ($105,000) => +$30,000
    const portfolio = store.get(portfolioSummaryAtom);
    expect(portfolio.hasHoldings).toBe(true);
    expect(portfolio.totalValue).toBe(135000);
    expect(portfolio.totalCost).toBe(105000);
    expect(portfolio.totalPl).toBe(30000);

    // 3. Filtered alerts
    store.set(filtersAtom, { userId: '', status: 'active', search: '' });
    expect(store.get(filteredAlertsAtom)).toHaveLength(1);
    expect(store.get(filteredAlertsAtom)[0].id).toBe(10);

    store.set(filtersAtom, { userId: '2', status: 'all', search: 'eth' });
    expect(store.get(filteredAlertsAtom)).toHaveLength(1);
    expect(store.get(filteredAlertsAtom)[0].id).toBe(11);
  });

  describe('useRealtimeStream SSE Hook', () => {
    let mockEventSourceInstances = [];
    const originalEventSource = globalThis.EventSource;

    beforeEach(() => {
      mockEventSourceInstances = [];
      globalThis.EventSource = vi.fn(function MockEventSource(url, options) {
        this.url = url;
        this.options = options;
        this.listeners = {};
        this.close = vi.fn();
        this.addEventListener = vi.fn((event, handler) => {
          this.listeners[event] = handler;
        });
        mockEventSourceInstances.push(this);
      });
    });

    afterEach(() => {
      globalThis.EventSource = originalEventSource;
    });

    it('connects to /api/stream, patches live prices and triggered alerts, and toggles pause state', () => {
      const store = createStore();
      store.set(liveSyncEnabledAtom, true);
      store.set(assetsAtom, [
        {
          id: 1,
          symbol: 'BTC/USDT',
          name: 'Bitcoin',
          last_d1_close: 90000,
          change_24h_pct: 1.5,
          holding_qty: 1.0,
          avg_cost: 80000,
        },
      ]);
      store.set(alertsAtom, [
        {
          id: 101,
          asset_id: 1,
          asset_symbol: 'BTC/USDT',
          condition_type: 'ABOVE',
          target_price: 92000,
          last_d1_close: 90000,
          is_triggered: false,
        },
      ]);

      const wrapper = ({ children }) => <Provider store={store}>{children}</Provider>;
      const { result } = renderHook(() => useRealtimeStream({ enabled: true }), { wrapper });

      expect(mockEventSourceInstances).toHaveLength(1);
      const es = mockEventSourceInstances[0];
      expect(es.url).toBe('/api/stream');

      // Simulate connected event
      act(() => {
        es.listeners.connected();
      });
      expect(store.get(sseStatusAtom)).toBe('connected');

      // Simulate price_update event
      act(() => {
        es.listeners.price_update({
          data: JSON.stringify({
            assets: [{ id: 1, symbol: 'BTC/USDT', price: 93500, change_24h_pct: 4.2, source: 'OKX Live' }],
            timestamp: '2026-11-28T10:00:00Z',
          }),
        });
      });

      const updatedAsset = store.get(assetsAtom)[0];
      expect(updatedAsset.last_d1_close).toBe(93500);
      expect(updatedAsset.change_24h_pct).toBe(4.2);
      expect(updatedAsset.unrealised_pl).toBe(13500);

      // Simulate alert_trigger event
      act(() => {
        es.listeners.alert_trigger({
          data: JSON.stringify({
            alerts: [{ id: 101, asset_symbol: 'BTC/USDT', condition_type: 'ABOVE' }],
            timestamp: '2026-11-28T10:01:00Z',
          }),
        });
      });

      expect(store.get(alertsAtom)[0].is_triggered).toBe(true);

      // Toggle live sync OFF -> status becomes 'paused' and EventSource closes
      act(() => {
        result.current.toggleLiveSync();
      });
      expect(store.get(liveSyncEnabledAtom)).toBe(false);
      expect(store.get(sseStatusAtom)).toBe('paused');
      expect(es.close).toHaveBeenCalled();
    });
  });
});
