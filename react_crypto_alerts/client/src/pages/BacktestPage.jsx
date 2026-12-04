/**
 * @file Gunbot Quant Strategy & Backtesting Page (`wouter` `/backtest` route)
 * @description Implements the 3-zone Quant Strategy Lab:
 * - Zone A: Mode Switcher (`Single Strategy Backtest`, `Multi-Strategy Comparison`, `Saved Strategy Presets`)
 *   & Quick Actions (`Export Gunbot JSON`, `Deploy as Live Alert`, `Ask AI`).
 * - Zone B: `BacktestConfigForm` (`Formik` + `Yup`).
 * - Zone C: `BacktestKpiGrid`, `BacktestChartsPanel`, `BacktestAiReviewCard`,
 *   Side-by-Side Comparison Table, and `BacktestTradesTable`.
 * @module pages/BacktestPage
 */

import { useState, useEffect, useCallback } from 'react';
import { useAtom, useSetAtom } from 'jotai';
import { Link, useLocation } from 'wouter';
import Swal from 'sweetalert2';
import {
  assetsAtom,
  exchangesAtom,
  strategiesCatalogAtom,
  savedStrategiesAtom,
  activeBacktestConfigAtom,
  backtestResultAtom,
  comparisonResultsAtom,
  editingAlertAtom,
} from '../atoms/cryptoAlertsAtoms.js';
import {
  fetchDashboardData,
  fetchAssetChartData,
  runBacktest,
  compareBacktestStrategies,
  fetchSavedStrategies,
  saveStrategyPreset,
  deleteStrategyPreset,
} from '../api/cryptoAlertsApi.js';
import {
  GQ_STRATEGIES_CATALOG,
  buildDefaultParamsForStrategy,
  buildGunbotConfigExport,
  runPhase0PreviewSimulation,
  getStrategyMeta,
} from '../utils/backtestCatalog.js';
import Navbar from '../components/common/Navbar.jsx';
import BacktestConfigForm from '../components/backtest/BacktestConfigForm.jsx';
import BacktestKpiGrid from '../components/backtest/BacktestKpiGrid.jsx';
import BacktestChartsPanel from '../components/backtest/BacktestChartsPanel.jsx';
import BacktestAiReviewCard from '../components/backtest/BacktestAiReviewCard.jsx';
import BacktestTradesTable from '../components/backtest/BacktestTradesTable.jsx';

export default function BacktestPage() {
  const [assets, setAssets] = useAtom(assetsAtom);
  const [exchanges, setExchanges] = useAtom(exchangesAtom);
  const setStrategiesCatalog = useSetAtom(strategiesCatalogAtom);
  const [savedStrategies, setSavedStrategies] = useAtom(savedStrategiesAtom);
  const [activeConfig, setActiveConfig] = useAtom(activeBacktestConfigAtom);
  const [backtestResult, setBacktestResult] = useAtom(backtestResultAtom);
  const [comparisonResults, setComparisonResults] = useAtom(comparisonResultsAtom);
  const setEditingAlert = useSetAtom(editingAlertAtom);

  const [, setLocation] = useLocation();
  const [mode, setMode] = useState('single'); // 'single' | 'compare' | 'presets'
  const [running, setRunning] = useState(false);
  const [compareCodes, setCompareCodes] = useState([
    'SPOT_GRID_ADVANCED',
    'SUPERTREND_150_EMA',
    'BB_RSI_ADX_MEAN_REV',
  ]);

  const bootstrapData = useCallback(async () => {
    setStrategiesCatalog(GQ_STRATEGIES_CATALOG);
    try {
      if (assets.length === 0 || exchanges.length === 0) {
        const dash = await fetchDashboardData();
        if (Array.isArray(dash.assets)) setAssets(dash.assets);
        if (Array.isArray(dash.exchanges)) setExchanges(dash.exchanges);
      }
    } catch {
      // Safe fallback if dashboard bootstrap fails in isolated mode
    }
    try {
      const saved = await fetchSavedStrategies();
      if (Array.isArray(saved?.strategies)) {
        setSavedStrategies(saved.strategies);
      }
    } catch {
      // Phase 1 backend endpoint optional in Phase 0 preview
    }
  }, [assets.length, exchanges.length, setAssets, setExchanges, setStrategiesCatalog, setSavedStrategies]);

  useEffect(() => {
    bootstrapData();
  }, [bootstrapData]);

  const handleRunSimulation = useCallback(
    async (configValues) => {
      setRunning(true);
      try {
        try {
          const apiResult = await runBacktest(configValues);
          if (apiResult?.result) {
            setBacktestResult(apiResult.result);
            return;
          }
        } catch {
          // Fall through to Phase 0 client preview using real OHLCV candles when available
        }

        const selectedAsset =
          assets.find((a) => Number(a.id) === Number(configValues.asset_id)) ||
          assets[0] || { id: 1, symbol: 'BTC/USDT', name: 'Bitcoin', last_d1_close: 95000 };

        let rawCandles = [];
        try {
          const chartData = await fetchAssetChartData(selectedAsset.id, {
            exchange_id: configValues.exchange_id || 1,
            timeframe: configValues.timeframe || '1d',
            days: configValues.lookback_candles || 180,
          });
          if (Array.isArray(chartData?.series)) {
            rawCandles = chartData.series;
          }
        } catch {
          // Fallback to synthetic series inside runPhase0PreviewSimulation
        }

        const preview = runPhase0PreviewSimulation(configValues, selectedAsset, rawCandles);
        setBacktestResult(preview);
      } finally {
        setRunning(false);
      }
    },
    [assets, setBacktestResult]
  );

  const handleRunComparison = async () => {
    if (compareCodes.length < 2) {
      if (typeof Swal?.fire === 'function') {
        Swal.fire({
          icon: 'warning',
          title: 'Select at least 2 strategies',
          text: 'Choose 2 to 4 strategies to compare side-by-side on identical candles.',
        });
      }
      return;
    }

    setRunning(true);
    try {
      try {
        const apiRes = await compareBacktestStrategies({
          ...activeConfig,
          strategy_codes: compareCodes,
        });
        if (Array.isArray(apiRes?.results)) {
          setComparisonResults(apiRes.results);
          return;
        }
      } catch {
        // Fallback to Phase 0 preview comparison
      }

      const selectedAsset =
        assets.find((a) => Number(a.id) === Number(activeConfig.asset_id)) ||
        assets[0] || { id: 1, symbol: 'BTC/USDT', name: 'Bitcoin', last_d1_close: 95000 };

      let rawCandles = [];
      try {
        const chartData = await fetchAssetChartData(selectedAsset.id, {
          exchange_id: activeConfig.exchange_id || 1,
          timeframe: activeConfig.timeframe || '1d',
          days: activeConfig.lookback_candles || 180,
        });
        if (Array.isArray(chartData?.series)) {
          rawCandles = chartData.series;
        }
      } catch {
        // Synthetic fallback handled in simulator
      }

      const results = compareCodes.map((code) =>
        runPhase0PreviewSimulation(
          {
            ...activeConfig,
            strategy_code: code,
            params: buildDefaultParamsForStrategy(code),
          },
          selectedAsset,
          rawCandles
        )
      );
      setComparisonResults(results);
    } finally {
      setRunning(false);
    }
  };

  const handleSavePreset = async (values) => {
    const meta = getStrategyMeta(values.strategy_code);
    const presetName = `${meta.name} (${values.timeframe})`;
    try {
      const res = await saveStrategyPreset({
        name: presetName,
        strategy_code: values.strategy_code,
        timeframe: values.timeframe,
        params: values.params,
      });
      if (res?.strategy) {
        setSavedStrategies((prev) => [res.strategy, ...prev]);
      }
    } catch {
      // Phase 0 local preset fallback
      setSavedStrategies((prev) => [
        {
          id: Date.now(),
          name: presetName,
          strategy_code: values.strategy_code,
          timeframe: values.timeframe,
          params: values.params,
          config: values,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
    }
    if (typeof Swal?.fire === 'function') {
      Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: `Saved preset: ${presetName}`,
        showConfirmButton: false,
        timer: 2500,
      });
    }
  };

  const handleDeletePreset = async (id) => {
    try {
      await deleteStrategyPreset(id);
    } catch {
      // Local fallback
    }
    setSavedStrategies((prev) => prev.filter((item) => item.id !== id));
  };

  const handleExportGunbotJson = () => {
    const selectedAsset =
      assets.find((a) => Number(a.id) === Number(activeConfig.asset_id)) || assets[0];
    const jsonPayload = buildGunbotConfigExport(
      activeConfig,
      selectedAsset?.symbol || 'BTC/USDT'
    );
    const blob = new Blob([JSON.stringify(jsonPayload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gunbot_${activeConfig.strategy_code.toLowerCase()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDeployAsLiveAlert = () => {
    const selectedAsset =
      assets.find((a) => Number(a.id) === Number(activeConfig.asset_id)) || assets[0];
    const meta = getStrategyMeta(activeConfig.strategy_code);
    const currentPrice = Number(selectedAsset?.last_d1_close) || 95000;

    setEditingAlert({
      isPrefill: true,
      asset_id: selectedAsset?.id || 1,
      exchange_id: activeConfig.exchange_id || 1,
      condition_type: meta.defaultAlertCondition || 'ABOVE',
      target_price:
        meta.defaultAlertCondition === 'RSI_BELOW'
          ? 32
          : meta.defaultAlertCondition === 'VOLUME_SPIKE'
            ? 2.0
            : Number((currentPrice * 0.98).toFixed(2)),
      notification_channel: 'IN_APP',
      prefillLabel: `Deployed from GQ Strategy: ${meta.name}`,
    });
    setLocation('/');
  };

  const toggleCompareCode = (code) => {
    setCompareCodes((prev) => {
      if (prev.includes(code)) {
        return prev.filter((c) => c !== code);
      }
      if (prev.length >= 4) return prev;
      return [...prev, code];
    });
  };

  return (
    <>
      <Navbar />
      <main className="container-fluid px-4 py-4">
        {/* Zone A: Top Quant Mode & Quick Actions Bar */}
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
          <div>
            <h4 className="fw-bold mb-1">🧪 Gunbot Quant — Strategy &amp; Backtesting Lab</h4>
            <small className="text-secondary">
              Screen setups, simulate historical equity curves, compare strategies side-by-side, and
              deploy to live alerts
            </small>
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2">
            <button
              type="button"
              className="btn btn-sm btn-outline-success fw-semibold"
              onClick={handleDeployAsLiveAlert}
            >
              🔔 Deploy as Live Alert
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-info fw-semibold"
              onClick={handleExportGunbotJson}
            >
              📥 Export Gunbot JSON
            </button>
            <Link
              href="/strategy"
              className="btn btn-sm btn-outline-primary fw-semibold text-decoration-none"
            >
              ⚙️ Strategy Editor
            </Link>
            <Link href="/" className="btn btn-sm btn-outline-secondary text-decoration-none">
              ← Back to Dashboard
            </Link>
          </div>
        </div>

        {/* Mode Switcher Tabs */}
        <ul className="nav nav-tabs mb-4">
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link ${mode === 'single' ? 'active fw-semibold' : ''}`}
              onClick={() => setMode('single')}
            >
              📈 Single Strategy Backtest
            </button>
          </li>
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link ${mode === 'compare' ? 'active fw-semibold' : ''}`}
              onClick={() => setMode('compare')}
            >
              ⚖️ Multi-Strategy Comparison
            </button>
          </li>
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link ${mode === 'presets' ? 'active fw-semibold' : ''}`}
              onClick={() => setMode('presets')}
            >
              🗂️ Saved Strategy Presets ({savedStrategies.length})
            </button>
          </li>
        </ul>

        {mode === 'single' && (
          <div className="row g-4">
            <section className="col-lg-4 col-md-5 col-sm-12">
              <BacktestConfigForm
                onRunSimulation={handleRunSimulation}
                onSavePreset={handleSavePreset}
                running={running}
              />
            </section>

            <section className="col-lg-8 col-md-7 col-sm-12">
              {!backtestResult ? (
                <div className="card shadow-sm">
                  <div className="card-body text-center py-5 text-secondary">
                    <div className="fs-1 mb-2">🧪</div>
                    <h5 className="fw-bold text-body">Ready to Simulate Gunbot Quant Strategies</h5>
                    <p className="small mb-3">
                      Select an asset, timeframe, and strategy on the left panel, then click{' '}
                      <strong>▶️ Run Simulation</strong> to inspect ROI, Alpha, Drawdown, and Trade
                      Fills.
                    </p>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm fw-semibold"
                      onClick={() => handleRunSimulation(activeConfig)}
                      disabled={running}
                    >
                      {running ? '⏳ Simulating...' : '▶️ Run Default SpotGrid Simulation'}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {backtestResult.isPreviewSimulation && (
                    <div className="alert alert-info py-2 small d-flex justify-content-between align-items-center mb-3">
                      <span>
                        <strong>Phase 0 UI Preview Mode:</strong> Simulating{' '}
                        <strong>{backtestResult.strategyName}</strong> on{' '}
                        <strong>{backtestResult.symbol}</strong> ({backtestResult.timeframe}).
                      </span>
                      <span className="badge bg-info text-dark">Client Preview</span>
                    </div>
                  )}
                  <BacktestKpiGrid metrics={backtestResult.metrics} />
                  {Array.isArray(backtestResult.batchSummary) &&
                    backtestResult.batchSummary.length > 0 && (
                      <div className="card shadow-sm mb-3">
                        <div className="card-header bg-body-tertiary py-2 d-flex justify-content-between align-items-center">
                          <h6 className="card-title fw-bold m-0 text-body">
                            🪙 Watchlist Batch Breakdown
                          </h6>
                          <span className="badge bg-primary-subtle text-primary border">
                            {backtestResult.batchSummary.length} Pairs
                          </span>
                        </div>
                        <div className="table-responsive">
                          <table className="table table-sm table-hover align-middle mb-0 small">
                            <thead className="table-light">
                              <tr>
                                <th className="ps-3">Pair</th>
                                <th>Net ROI %</th>
                                <th>Buy &amp; Hold %</th>
                                <th>Win Rate</th>
                                <th>Max DD</th>
                                <th>Profit Factor</th>
                                <th className="text-end pe-3">Trades</th>
                              </tr>
                            </thead>
                            <tbody>
                              {backtestResult.batchSummary.map((row) => (
                                <tr key={row.symbol}>
                                  <td className="ps-3 fw-bold">{row.symbol}</td>
                                  <td
                                    className={`fw-bold ${
                                      Number(row.netRoiPct) >= 0 ? 'text-success' : 'text-danger'
                                    }`}
                                  >
                                    {Number(row.netRoiPct) >= 0 ? '+' : ''}
                                    {row.netRoiPct}%
                                  </td>
                                  <td>{row.buyHoldRoiPct}%</td>
                                  <td>{row.winRatePct}%</td>
                                  <td className="text-danger">-{row.maxDrawdownPct}%</td>
                                  <td>{row.profitFactor}</td>
                                  <td className="text-end pe-3">{row.totalTrades}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  <BacktestChartsPanel result={backtestResult} />
                  <BacktestAiReviewCard aiComparison={backtestResult.aiComparison} />
                  <BacktestTradesTable trades={backtestResult.trades} />
                </>
              )}
            </section>
          </div>
        )}

        {mode === 'compare' && (
          <div className="card shadow-sm">
            <div className="card-header bg-body-tertiary py-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
              <div>
                <h6 className="fw-bold m-0">
                  ⚖️ Side-by-Side Strategy Comparison (Identical Candles &amp; Capital)
                </h6>
                <small className="text-secondary">
                  Select 2–4 Gunbot Quant strategies to benchmark return vs. drawdown
                </small>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm fw-semibold"
                onClick={handleRunComparison}
                disabled={running}
              >
                {running ? '⏳ Comparing...' : '⚖️ Run Comparison'}
              </button>
            </div>
            <div className="card-body">
              <div className="d-flex flex-wrap gap-2 mb-3">
                {GQ_STRATEGIES_CATALOG.map((st) => {
                  const selected = compareCodes.includes(st.code);
                  return (
                    <button
                      key={st.code}
                      type="button"
                      className={`btn btn-sm ${
                        selected ? 'btn-primary' : 'btn-outline-secondary'
                      }`}
                      onClick={() => toggleCompareCode(st.code)}
                    >
                      {selected ? '✓ ' : ''}
                      {st.pdfRef} {st.name}
                    </button>
                  );
                })}
              </div>

              {comparisonResults.length > 0 ? (
                <div className="table-responsive">
                  <table className="table table-hover align-middle small mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Strategy</th>
                        <th>Net ROI %</th>
                        <th>Buy &amp; Hold %</th>
                        <th>Alpha %</th>
                        <th>Max Drawdown</th>
                        <th>Win Rate</th>
                        <th>Profit Factor</th>
                        <th>Sharpe</th>
                        <th>Trades</th>
                      </tr>
                    </thead>
                    <tbody>
                      {comparisonResults.map((res) => {
                        const m = res.metrics;
                        const isPos = Number(m.netRoiPct) >= 0;
                        return (
                          <tr key={res.strategyCode}>
                            <td className="fw-bold">{res.strategyName}</td>
                            <td className={`fw-bold ${isPos ? 'text-success' : 'text-danger'}`}>
                              {isPos ? '+' : ''}
                              {m.netRoiPct}%
                            </td>
                            <td>{m.buyHoldRoiPct}%</td>
                            <td className={m.alphaPct >= 0 ? 'text-success' : 'text-warning'}>
                              {m.alphaPct >= 0 ? '+' : ''}
                              {m.alphaPct}%
                            </td>
                            <td className="text-danger">-{m.maxDrawdownPct}%</td>
                            <td>{m.winRatePct}%</td>
                            <td>{m.profitFactor}</td>
                            <td>{m.sharpeRatio}</td>
                            <td>{m.totalTrades}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-4 text-secondary small">
                  Click <strong>⚖️ Run Comparison</strong> to benchmark your selected strategies.
                </div>
              )}
            </div>
          </div>
        )}

        {mode === 'presets' && (
          <div className="card shadow-sm">
            <div className="card-header bg-body-tertiary py-3">
              <h6 className="fw-bold m-0">🗂️ Saved Strategy Presets</h6>
            </div>
            <div className="card-body">
              {savedStrategies.length === 0 ? (
                <div className="text-center py-4 text-secondary small">
                  No saved presets yet. Configure a strategy in{' '}
                  <strong>Single Strategy Backtest</strong> and click <strong>💾 Save</strong>.
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-sm table-hover align-middle small mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Preset Name</th>
                        <th>Strategy Code</th>
                        <th>Timeframe</th>
                        <th className="text-end">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {savedStrategies.map((preset) => (
                        <tr key={preset.id}>
                          <td className="fw-semibold">{preset.name}</td>
                          <td>
                            <code>{preset.strategy_code}</code>
                          </td>
                          <td>{preset.timeframe}</td>
                          <td className="text-end">
                            <div className="d-inline-flex gap-1">
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-primary py-0 px-2"
                                onClick={() => {
                                  if (preset.config) {
                                    setActiveConfig(preset.config);
                                  } else {
                                    setActiveConfig((prev) => ({
                                      ...prev,
                                      strategy_code: preset.strategy_code,
                                      timeframe: preset.timeframe || '1d',
                                      params:
                                        preset.params ||
                                        buildDefaultParamsForStrategy(preset.strategy_code),
                                    }));
                                  }
                                  setMode('single');
                                }}
                              >
                                Load
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger py-0 px-2"
                                onClick={() => handleDeletePreset(preset.id)}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </>
  );
}
