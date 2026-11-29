/**
 * @file Interactive ApexCharts Backtest Visualization Panel
 * @description Renders 3 interactive tabs:
 * 1. Equity Curve vs. Buy & Hold Benchmark
 * 2. Price Candlesticks & Trade Execution Markers (BUY / SELL)
 * 3. Underwater Drawdown (%) Curve
 * @module components/backtest/BacktestChartsPanel
 */

import { useState, useEffect, useRef } from 'react';
import { useAtomValue } from 'jotai';
import PropTypes from 'prop-types';
import { themeAtom } from '../../atoms/cryptoAlertsAtoms.js';

export default function BacktestChartsPanel({ result }) {
  const theme = useAtomValue(themeAtom);
  const [activeTab, setActiveTab] = useState('equity');
  const chartRef = useRef(null);
  const apexRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    async function renderChart() {
      if (!chartRef.current || !result) return;
      if (typeof window !== 'undefined' && navigator?.userAgent?.includes('jsdom')) {
        return;
      }

      const resolvedTheme =
        theme === 'auto'
          ? window.matchMedia?.('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light'
          : theme;
      const isDark = resolvedTheme === 'dark';

      try {
        const ApexChartsModule = await import('apexcharts');
        const ApexCharts = ApexChartsModule.default || ApexChartsModule;
        if (cancelled || !chartRef.current) return;

        if (apexRef.current) {
          apexRef.current.destroy();
          apexRef.current = null;
        }

        let options;
        if (activeTab === 'equity') {
          const equityPts = (result.equityCurve || []).map((p) => ({ x: p.x, y: p.strategy }));
          const bhPts = (result.equityCurve || []).map((p) => ({ x: p.x, y: p.buyHold }));
          options = {
            chart: {
              type: 'area',
              height: 330,
              toolbar: { show: true },
              background: 'transparent',
            },
            theme: { mode: resolvedTheme },
            colors: ['#0d6efd', '#adb5bd'],
            stroke: { curve: 'smooth', width: [2.5, 2], dashArray: [0, 5] },
            fill: {
              type: ['gradient', 'solid'],
              opacity: [0.25, 0],
            },
            dataLabels: { enabled: false },
            series: [
              { name: `${result.strategyName || 'Strategy'} Equity ($)`, data: equityPts },
              { name: 'Buy & Hold Benchmark ($)', data: bhPts },
            ],
            xaxis: { type: 'datetime' },
            yaxis: {
              labels: {
                formatter: (val) => `$${Number(val).toLocaleString('en-US')}`,
              },
            },
            grid: { borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)' },
          };
        } else if (activeTab === 'candles') {
          const buyMarkers = (result.trades || []).map((t) => ({
            x: t.entryTime,
            y: t.entryPrice,
            marker: { size: 5, fillColor: '#198754', strokeColor: '#ffffff', radius: 2 },
            label: {
              borderColor: '#198754',
              style: { color: '#fff', background: '#198754', fontSize: '10px' },
              text: `BUY $${t.entryPrice}`,
            },
          }));
          const sellMarkers = (result.trades || []).map((t) => ({
            x: t.exitTime,
            y: t.exitPrice,
            marker: { size: 5, fillColor: '#dc3545', strokeColor: '#ffffff', radius: 2 },
            label: {
              borderColor: '#dc3545',
              style: { color: '#fff', background: '#dc3545', fontSize: '10px' },
              text: `SELL (${t.netPnlPct >= 0 ? '+' : ''}${t.netPnlPct}%)`,
            },
          }));

          options = {
            chart: {
              type: 'candlestick',
              height: 330,
              toolbar: { show: true },
              background: 'transparent',
            },
            theme: { mode: resolvedTheme },
            series: [{ name: result.symbol || 'Price', data: result.candles || [] }],
            xaxis: { type: 'datetime' },
            yaxis: {
              tooltip: { enabled: true },
              labels: { formatter: (val) => `$${Number(val).toLocaleString('en-US')}` },
            },
            annotations: { points: [...buyMarkers, ...sellMarkers] },
            grid: { borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)' },
          };
        } else {
          const ddPts = (result.drawdownSeries || []).map((d) => ({ x: d.x, y: d.drawdownPct }));
          options = {
            chart: {
              type: 'area',
              height: 330,
              toolbar: { show: false },
              background: 'transparent',
            },
            theme: { mode: resolvedTheme },
            colors: ['#dc3545'],
            stroke: { curve: 'straight', width: 2 },
            fill: { type: 'gradient', opacity: 0.35 },
            dataLabels: { enabled: false },
            series: [{ name: 'Underwater Drawdown (%)', data: ddPts }],
            xaxis: { type: 'datetime' },
            yaxis: {
              max: 0,
              labels: { formatter: (val) => `${Number(val).toFixed(1)}%` },
            },
            grid: { borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)' },
          };
        }

        const chart = new ApexCharts(chartRef.current, options);
        apexRef.current = chart;
        await chart.render();
      } catch {
        // Safe fallback in headless environments
      }
    }

    renderChart();

    return () => {
      cancelled = true;
      if (apexRef.current) {
        apexRef.current.destroy();
        apexRef.current = null;
      }
    };
  }, [result, activeTab, theme]);

  if (!result) return null;

  return (
    <div className="card shadow-sm mb-3">
      <div className="card-header bg-body-tertiary py-2 border-bottom d-flex flex-wrap justify-content-between align-items-center gap-2">
        <ul className="nav nav-pills nav-pills-sm card-header-pills small">
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link py-1 px-2 ${activeTab === 'equity' ? 'active' : ''}`}
              onClick={() => setActiveTab('equity')}
            >
              📈 Equity vs. Buy &amp; Hold
            </button>
          </li>
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link py-1 px-2 ${activeTab === 'candles' ? 'active' : ''}`}
              onClick={() => setActiveTab('candles')}
            >
              🕯️ Candlesticks &amp; Trade Markers
            </button>
          </li>
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link py-1 px-2 ${activeTab === 'drawdown' ? 'active' : ''}`}
              onClick={() => setActiveTab('drawdown')}
            >
              📉 Underwater Drawdown (%)
            </button>
          </li>
        </ul>
        <span className="badge bg-secondary-subtle text-secondary border">
          {result.symbol} • {result.timeframe}
        </span>
      </div>
      <div className="card-body p-2">
        <div ref={chartRef} style={{ minHeight: '330px' }} />
      </div>
    </div>
  );
}

BacktestChartsPanel.propTypes = {
  result: PropTypes.shape({
    symbol: PropTypes.string,
    timeframe: PropTypes.string,
    strategyName: PropTypes.string,
    equityCurve: PropTypes.array,
    drawdownSeries: PropTypes.array,
    candles: PropTypes.array,
    trades: PropTypes.array,
  }),
};
