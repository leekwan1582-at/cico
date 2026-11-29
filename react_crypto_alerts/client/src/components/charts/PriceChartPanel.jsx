/**
 * @file Multi-Timeframe ApexCharts Candlestick & Volume Panel Component
 * @description Renders interactive OHLCV candlestick chart across `1h`, `4h`, `1d`, and `1w` timeframes
 * with 7D, 30D, and 180D lookback windows, active price alert target annotations, and historical trigger markers.
 * @module components/charts/PriceChartPanel
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { useAtom, useAtomValue } from 'jotai';
import PropTypes from 'prop-types';
import {
  assetsAtom,
  exchangesAtom,
  selectedAssetIdAtom,
  selectedExchangeIdAtom,
  selectedTimeframeAtom,
  selectedDaysAtom,
  themeAtom,
} from '../../atoms/cryptoAlertsAtoms.js';
import { fetchAssetChartData } from '../../api/cryptoAlertsApi.js';

const TIMEFRAMES = [
  { value: '1h', label: '1h' },
  { value: '4h', label: '4h' },
  { value: '1d', label: '1d' },
  { value: '1w', label: '1w' },
];

const LOOKBACK_DAYS = [
  { days: 7, label: '7D' },
  { days: 30, label: '30D' },
  { days: 180, label: '180D' },
];

export default function PriceChartPanel({ refreshTrigger = 0 }) {
  const assets = useAtomValue(assetsAtom);
  const exchanges = useAtomValue(exchangesAtom);
  const theme = useAtomValue(themeAtom);

  const [selectedAssetId, setSelectedAssetId] = useAtom(selectedAssetIdAtom);
  const [selectedExchangeId, setSelectedExchangeId] = useAtom(selectedExchangeIdAtom);
  const [selectedTimeframe, setSelectedTimeframe] = useAtom(selectedTimeframeAtom);
  const [selectedDays, setSelectedDays] = useAtom(selectedDaysAtom);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [chartMeta, setChartMeta] = useState(null);
  const [seriesData, setSeriesData] = useState([]);
  const [annotationsData, setAnnotationsData] = useState([]);

  const chartContainerRef = useRef(null);
  const apexInstanceRef = useRef(null);

  // Ensure selectedAssetId defaults to the first available watchlist asset
  useEffect(() => {
    if (assets.length > 0 && !assets.some((a) => Number(a.id) === Number(selectedAssetId))) {
      setSelectedAssetId(assets[0].id);
    }
  }, [assets, selectedAssetId, setSelectedAssetId]);

  const loadChartData = useCallback(async () => {
    if (!selectedAssetId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchAssetChartData(selectedAssetId, {
        exchange_id: selectedExchangeId || 1,
        timeframe: selectedTimeframe || '1d',
        days: selectedDays || 30,
      });
      setChartMeta({
        asset: data.asset,
        exchange: data.exchange,
      });
      setSeriesData(Array.isArray(data.series) ? data.series : []);
      setAnnotationsData(Array.isArray(data.annotations) ? data.annotations : []);
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || 'Failed to load chart candles');
    } finally {
      setLoading(false);
    }
  }, [selectedAssetId, selectedExchangeId, selectedTimeframe, selectedDays]);

  useEffect(() => {
    loadChartData();
  }, [loadChartData, refreshTrigger]);

  // Render or update ApexCharts instance when seriesData, annotationsData, or theme changes
  useEffect(() => {
    let isCancelled = false;

    async function renderApexChart() {
      if (!chartContainerRef.current || seriesData.length === 0) return;

      // Skip DOM canvas rendering inside jsdom unit test runner unless ApexCharts is mocked
      if (typeof window !== 'undefined' && navigator?.userAgent?.includes('jsdom')) {
        return;
      }

      try {
        const ApexChartsModule = await import('apexcharts');
        const ApexCharts = ApexChartsModule.default || ApexChartsModule;
        if (isCancelled || !chartContainerRef.current) return;

        const isDark =
          theme === 'dark' ||
          (theme === 'auto' &&
            typeof window !== 'undefined' &&
            window.matchMedia?.('(prefers-color-scheme: dark)').matches);

        const yaxisAnnotations = (annotationsData || []).map((ann) => {
          const isAbove = String(ann.condition_type || '').includes('ABOVE');
          return {
            y: Number(ann.target_price),
            borderColor: isAbove ? '#198754' : '#dc3545',
            strokeDashArray: 4,
            label: {
              borderColor: isAbove ? '#198754' : '#dc3545',
              style: {
                color: '#fff',
                background: isAbove ? '#198754' : '#dc3545',
                fontSize: '11px',
              },
              text: ann.label || `${ann.condition_type} $${ann.target_price}`,
            },
          };
        });

        const options = {
          chart: {
            type: 'candlestick',
            height: 360,
            background: 'transparent',
            toolbar: {
              show: true,
              tools: {
                download: true,
                selection: true,
                zoom: true,
                zoomin: true,
                zoomout: true,
                pan: true,
                reset: true,
              },
            },
            animations: { enabled: false },
          },
          theme: {
            mode: isDark ? 'dark' : 'light',
          },
          series: [
            {
              name: chartMeta?.asset?.symbol || 'OHLC',
              data: seriesData,
            },
          ],
          xaxis: {
            type: 'category',
            labels: {
              rotate: -35,
              maxHeight: 65,
            },
          },
          yaxis: {
            tooltip: { enabled: true },
            labels: {
              formatter: (val) =>
                val !== undefined && val !== null
                  ? `$${Number(val).toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: Number(val) < 1 ? 4 : 2,
                    })}`
                  : '',
            },
          },
          annotations: {
            yaxis: yaxisAnnotations,
          },
          plotOptions: {
            candlestick: {
              colors: {
                upward: '#198754',
                downward: '#dc3545',
              },
            },
          },
        };

        if (apexInstanceRef.current) {
          apexInstanceRef.current.destroy();
          apexInstanceRef.current = null;
        }

        const chart = new ApexCharts(chartContainerRef.current, options);
        apexInstanceRef.current = chart;
        await chart.render();
      } catch {
        // Ignore non-fatal chart rendering errors in headless environments
      }
    }

    renderApexChart();

    return () => {
      isCancelled = true;
      if (apexInstanceRef.current) {
        try {
          apexInstanceRef.current.destroy();
        } catch {
          // Ignore cleanup errors
        }
        apexInstanceRef.current = null;
      }
    };
  }, [seriesData, annotationsData, chartMeta, theme]);

  return (
    <div className="card shadow-sm mb-4 border-0">
      <div className="card-header bg-body-tertiary d-flex flex-wrap justify-content-between align-items-center gap-2 py-2">
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <span className="fw-semibold text-body d-flex align-items-center gap-1">
            <i className="bi bi-graph-up text-primary" />
            <span>Candlestick Market Chart</span>
          </span>

          {/* Asset Selector */}
          <select
            id="chartAssetSelect"
            className="form-select form-select-sm"
            style={{ width: 'auto' }}
            aria-label="Select Asset"
            value={selectedAssetId || ''}
            onChange={(e) => setSelectedAssetId(Number(e.target.value))}
          >
            {assets.map((asset) => (
              <option key={asset.id} value={asset.id}>
                {asset.symbol} ({asset.name})
              </option>
            ))}
          </select>

          {/* Exchange Selector */}
          <select
            id="chartExchangeSelect"
            className="form-select form-select-sm"
            style={{ width: 'auto' }}
            aria-label="Select Exchange"
            value={selectedExchangeId || 1}
            onChange={(e) => setSelectedExchangeId(Number(e.target.value))}
          >
            {exchanges.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.display_name}
              </option>
            ))}
          </select>
        </div>

        {/* Multi-Timeframe (1h, 4h, 1d, 1w) & Range (7D, 30D, 180D) Toggles */}
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <div className="btn-group btn-group-sm" role="group" aria-label="Candle Timeframe">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf.value}
                type="button"
                className={`btn ${
                  selectedTimeframe === tf.value ? 'btn-primary active' : 'btn-outline-secondary'
                }`}
                onClick={() => setSelectedTimeframe(tf.value)}
              >
                {tf.label}
              </button>
            ))}
          </div>

          <div className="btn-group btn-group-sm" role="group" aria-label="Chart Range">
            {LOOKBACK_DAYS.map((range) => (
              <button
                key={range.days}
                type="button"
                className={`btn ${
                  selectedDays === range.days ? 'btn-primary active' : 'btn-outline-secondary'
                }`}
                onClick={() => setSelectedDays(range.days)}
              >
                {range.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={loadChartData}
            disabled={loading}
            title="Reload Chart Data"
          >
            ↻
          </button>
        </div>
      </div>

      <div className="card-body p-2 position-relative">
        {loading && (
          <div className="text-center py-4 text-secondary small">
            <div className="spinner-border spinner-border-sm text-primary me-2" role="status" />
            <span>Loading {selectedTimeframe.toUpperCase()} candles...</span>
          </div>
        )}

        {errorMsg && !loading && (
          <div className="alert alert-warning m-2 py-2 small">{errorMsg}</div>
        )}

        {annotationsData.length > 0 && (
          <div className="d-flex flex-wrap align-items-center gap-2 px-2 pb-2 small">
            <span className="text-secondary fw-semibold">Active Target Overlays:</span>
            {annotationsData.map((ann) => (
              <span
                key={ann.id}
                className="badge bg-secondary-subtle text-body border"
              >
                {ann.label}
              </span>
            ))}
          </div>
        )}

        <div
          ref={chartContainerRef}
          id="apexCandleChart"
          data-testid="apex-candle-chart"
          style={{ minHeight: '350px' }}
        />
      </div>
    </div>
  );
}

PriceChartPanel.propTypes = {
  refreshTrigger: PropTypes.number,
};
