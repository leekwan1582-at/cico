/**
 * @file Coin Deep Analysis & 200-Week SMA Generational Value Buy Option Modal Component
 * @description Executes or loads the deep analysis report (`POST /api/assets/:id/analysis`)
 * displaying composite score (0-100), risk level, 200W SMA Generational Value Buy Option banner,
 * technical indicators breakdown (with explicit deficit reasons when <200w or <200d candles),
 * Gemini AI bull/bear market scenarios, printable PDF link, JSON export, and 1-click 200W SMA Buy Alert prefill.
 * @module components/analysis/CoinAnalysisModal
 */

import { useState, useEffect, useCallback } from 'react';
import { useSetAtom } from 'jotai';
import { Link } from 'wouter';
import PropTypes from 'prop-types';
import { editingAlertAtom } from '../../atoms/cryptoAlertsAtoms.js';
import { runCoinDeepAnalysis } from '../../api/cryptoAlertsApi.js';

export default function CoinAnalysisModal({ show, asset, exchangeId = 1, onClose }) {
  const setEditingAlert = useSetAtom(editingAlertAtom);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [report, setReport] = useState(null);

  const executeAnalysis = useCallback(async () => {
    if (!asset?.id) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const response = await runCoinDeepAnalysis(asset.id, exchangeId || 1);
      setReport(response.report || null);
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.error || err.message || 'Failed to complete coin deep analysis'
      );
    } finally {
      setLoading(false);
    }
  }, [asset, exchangeId]);

  useEffect(() => {
    if (show && asset?.id) {
      executeAnalysis();
    } else if (!show) {
      setReport(null);
      setErrorMsg(null);
    }
  }, [show, asset, executeAnalysis]);

  if (!show || !asset) return null;

  const metrics = report?.metrics || {};
  const tech = metrics.technicals || report?.technicals || {};
  const sma200w = metrics.sma200wEval || report?.sma200wEval || {};
  const sent = metrics.sentiment || report?.sentiment || {};
  const buyOpt = report?.buyOption || metrics.buyOption || null;
  const scorecardDetails = report?.scorecardDetails || metrics.scorecardDetails || null;
  const aiCommentary = report?.aiCommentary || metrics.aiCommentary || null;

  const handlePrefill200wBuyAlert = () => {
    const targetFloor = sma200w.sma200w || buyOpt?.targetEntry;
    if (!targetFloor) return;

    setEditingAlert({
      isPrefill: true,
      asset_id: asset.id,
      exchange_id: exchangeId || 1,
      condition_type: 'BELOW',
      condition_metric: 'PRICE',
      target_price: Number(Number(targetFloor).toFixed(2)),
      notification_channel: 'IN_APP',
      prefillLabel: `${asset.symbol} 200-Week SMA Macro Floor ($${Number(
        targetFloor
      ).toLocaleString('en-US')})`,
    });

    if (typeof onClose === 'function') {
      onClose();
    }

    if (typeof document !== 'undefined') {
      const formEl = document.getElementById('alertFormCard');
      if (formEl && typeof formEl.scrollIntoView === 'function') {
        formEl.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  let signalBadgeClass = 'bg-secondary';
  if (report?.overallSignal?.includes('BUY')) signalBadgeClass = 'bg-success';
  else if (report?.overallSignal?.includes('SELL')) signalBadgeClass = 'bg-danger';

  return (
    <div
      className="modal fade show d-block"
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="coinAnalysisModalTitle"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.65)' }}
    >
      <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <div className="modal-content shadow-lg">
          <div className="modal-header bg-body-tertiary">
            <h5 className="modal-title fw-bold" id="coinAnalysisModalTitle">
              🔍 {asset.symbol} Deep Analysis &amp; 200W SMA Buy Option
            </h5>
            <button
              type="button"
              className="btn-close"
              aria-label="Close"
              onClick={onClose}
            />
          </div>

          <div className="modal-body">
            {loading && (
              <div className="text-center py-5">
                <div className="spinner-border text-primary mb-3" role="status" />
                <div className="fw-semibold">
                  Computing 200-Week SMA, RSI, MACD, Bollinger Bands &amp; Sentiment for{' '}
                  {asset.symbol}...
                </div>
              </div>
            )}

            {errorMsg && !loading && (
              <div className="alert alert-danger d-flex justify-content-between align-items-center">
                <span>{errorMsg}</span>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-danger"
                  onClick={executeAnalysis}
                >
                  Retry
                </button>
              </div>
            )}

            {report && !loading && (
              <div>
                {/* 200W SMA Generational Value Buy Option Banner */}
                {buyOpt && (
                  <div className="generational-buy-banner p-3 mb-3">
                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
                      <span
                        className={`badge ${
                          buyOpt.eligible ? 'bg-success' : 'bg-info text-dark'
                        } fs-6`}
                      >
                        {buyOpt.badge || '200W SMA Macro Valuation'}
                      </span>
                      <span className="small text-secondary">
                        Risk Level: <strong>{report.riskLevel}</strong>
                      </span>
                    </div>
                    <p className="small mb-2">{buyOpt.rationale}</p>
                    {buyOpt.targetEntry && (
                      <div className="row g-2 small text-center">
                        <div className="col-sm-4">
                          <div className="p-2 border rounded bg-body-tertiary">
                            <span className="text-secondary d-block">Target Entry</span>
                            <strong className="text-success">
                              ${Number(buyOpt.targetEntry).toLocaleString('en-US')}
                            </strong>
                          </div>
                        </div>
                        <div className="col-sm-4">
                          <div className="p-2 border rounded bg-body-tertiary">
                            <span className="text-secondary d-block">Take Profit</span>
                            <strong className="text-primary">
                              ${Number(buyOpt.suggestedTakeProfit || 0).toLocaleString('en-US')}
                            </strong>
                          </div>
                        </div>
                        <div className="col-sm-4">
                          <div className="p-2 border rounded bg-body-tertiary">
                            <span className="text-secondary d-block">Stop Loss</span>
                            <strong className="text-danger">
                              ${Number(buyOpt.suggestedStopLoss || 0).toLocaleString('en-US')}
                            </strong>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Top Scorecard Metrics */}
                <div className="row g-2 mb-3 text-center">
                  <div className="col-6 col-md-3">
                    <div className="p-2 border rounded bg-body-tertiary">
                      <small className="text-secondary d-block">Overall Score</small>
                      <strong className="fs-5">{report.overallScore}/100</strong>
                    </div>
                  </div>
                  <div className="col-6 col-md-3">
                    <div className="p-2 border rounded bg-body-tertiary">
                      <small className="text-secondary d-block">Signal</small>
                      <span className={`badge ${signalBadgeClass}`}>
                        {report.overallSignal}
                      </span>
                    </div>
                  </div>
                  <div className="col-6 col-md-3">
                    <div className="p-2 border rounded bg-body-tertiary">
                      <small className="text-secondary d-block">Technicals (55%)</small>
                      <strong className="text-primary">{report.technicalScore}/100</strong>
                    </div>
                  </div>
                  <div className="col-6 col-md-3">
                    <div className="p-2 border rounded bg-body-tertiary">
                      <small className="text-secondary d-block">Sentiment (30%)</small>
                      <strong className="text-warning">{report.sentimentScore}/100</strong>
                    </div>
                  </div>
                </div>

                {/* Executive Summary */}
                <div className="p-2 mb-3 border rounded bg-body-tertiary">
                  <strong className="text-primary d-block mb-1">Executive Summary:</strong>
                  <div className="small" style={{ whiteSpace: 'pre-line' }}>
                    {report.summaryText}
                  </div>
                </div>

                {/* Gemini AI Bull / Bear Scenarios & Tactical Recommendation */}
                {aiCommentary && (
                  <div className="p-3 mb-3 border border-primary-subtle rounded bg-body-tertiary">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <strong className="text-primary">
                        🤖 Gemini AI Market Scenarios
                      </strong>
                      {aiCommentary.modelUsed && (
                        <span className="badge bg-primary" style={{ fontSize: '0.7rem' }}>
                          {aiCommentary.modelUsed}
                        </span>
                      )}
                    </div>
                    {aiCommentary.scorecardSummary && (
                      <div className="small text-secondary mb-2">
                        {aiCommentary.scorecardSummary}
                      </div>
                    )}
                    <div className="row g-2 small">
                      {aiCommentary.bullScenario && (
                        <div className="col-md-6">
                          <div className="p-2 border border-success-subtle rounded h-100">
                            <strong className="text-success d-block mb-1">Bull Scenario:</strong>
                            <span>{aiCommentary.bullScenario}</span>
                          </div>
                        </div>
                      )}
                      {aiCommentary.bearScenario && (
                        <div className="col-md-6">
                          <div className="p-2 border border-danger-subtle rounded h-100">
                            <strong className="text-danger d-block mb-1">Bear Scenario:</strong>
                            <span>{aiCommentary.bearScenario}</span>
                          </div>
                        </div>
                      )}
                    </div>
                    {aiCommentary.recommendation && (
                      <div className="mt-2 pt-2 border-top small">
                        <strong className="text-primary">Recommendation:</strong>{' '}
                        {aiCommentary.recommendation}
                      </div>
                    )}
                  </div>
                )}

                {/* Scorecard Component Weights & Factors Breakdown */}
                {scorecardDetails && (
                  <div className="p-2 mb-3 border rounded bg-body-tertiary">
                    <strong
                      className="text-secondary d-block mb-1 small text-uppercase"
                      style={{ letterSpacing: '0.5px' }}
                    >
                      Scorecard Component Weights &amp; Factors:
                    </strong>
                    <div className="row g-2 small">
                      <div className="col-4">
                        <div className="p-2 border rounded bg-body">
                          <span
                            className="text-secondary d-block"
                            style={{ fontSize: '0.72rem' }}
                          >
                            Technicals ({scorecardDetails.weights?.technical || '55%'})
                          </span>
                          <strong>
                            {scorecardDetails.technicalBreakdown?.score ?? report.technicalScore}/100
                          </strong>
                          <div className="text-secondary" style={{ fontSize: '0.7rem' }}>
                            Trend: {scorecardDetails.technicalBreakdown?.trend || 'N/A'}
                          </div>
                        </div>
                      </div>
                      <div className="col-4">
                        <div className="p-2 border rounded bg-body">
                          <span
                            className="text-secondary d-block"
                            style={{ fontSize: '0.72rem' }}
                          >
                            Sentiment ({scorecardDetails.weights?.sentiment || '30%'})
                          </span>
                          <strong>
                            {scorecardDetails.sentimentBreakdown?.score ?? report.sentimentScore}/100
                          </strong>
                          <div className="text-secondary" style={{ fontSize: '0.7rem' }}>
                            Mood: {scorecardDetails.sentimentBreakdown?.classification || 'N/A'}
                          </div>
                        </div>
                      </div>
                      <div className="col-4">
                        <div className="p-2 border rounded bg-body">
                          <span
                            className="text-secondary d-block"
                            style={{ fontSize: '0.72rem' }}
                          >
                            Macro Floor ({scorecardDetails.weights?.macroFloor || '15%'})
                          </span>
                          <strong>
                            {scorecardDetails.macroBreakdown?.isAtOrBelow200w
                              ? 'FLOOR'
                              : 'CYCLE'}
                          </strong>
                          <div className="text-secondary" style={{ fontSize: '0.7rem' }}>
                            {scorecardDetails.macroBreakdown?.distancePct !== null &&
                            scorecardDetails.macroBreakdown?.distancePct !== undefined
                              ? `${scorecardDetails.macroBreakdown.distancePct}% away`
                              : 'N/A'}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Technical & Macro Indicators Breakdown Table */}
                <div className="table-responsive small">
                  <table className="table table-sm align-middle mb-0">
                    <tbody>
                      <tr>
                        <td>
                          <strong>200-Week SMA</strong> (Macro Floor)
                        </td>
                        <td className="text-end fw-bold">
                          {sma200w.sma200w ? (
                            <span>
                              ${Number(sma200w.sma200w).toLocaleString('en-US')} (
                              {sma200w.distancePct > 0 ? '+' : ''}
                              {sma200w.distancePct}%)
                            </span>
                          ) : (
                            <span
                              className="badge bg-secondary-subtle text-secondary"
                              title="Requires at least 200 weekly candles"
                            >
                              {sma200w.reason || 'Insufficient data (<200w)'}
                            </span>
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <strong>50-Day / 200-Day SMA</strong>
                        </td>
                        <td className="text-end">
                          {tech.sma50 ? (
                            `$${Number(Number(tech.sma50).toFixed(2)).toLocaleString('en-US')}`
                          ) : (
                            <span className="badge bg-secondary-subtle text-secondary">
                              {tech.reasons?.sma50d || '<50d'}
                            </span>
                          )}
                          {' / '}
                          {tech.sma200 ? (
                            `$${Number(Number(tech.sma200).toFixed(2)).toLocaleString('en-US')}`
                          ) : (
                            <span className="badge bg-secondary-subtle text-secondary">
                              {tech.reasons?.sma200d || 'Insufficient data (<200d)'}
                            </span>
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <strong>RSI (14)</strong> / <strong>MACD</strong>
                        </td>
                        <td className="text-end">
                          RSI:{' '}
                          <strong>
                            {tech.rsi14 !== null && tech.rsi14 !== undefined
                              ? tech.rsi14
                              : tech.reasons?.rsi14 || '<15d'}
                          </strong>{' '}
                          | MACD:{' '}
                          <strong>
                            {tech.macd
                              ? tech.macd.histogram
                              : tech.reasons?.macd || '<35d'}
                          </strong>
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <strong>Bollinger Bands</strong> (Support / Resistance)
                        </td>
                        <td className="text-end">
                          $
                          {report.supportPrice
                            ? Number(report.supportPrice).toLocaleString('en-US')
                            : 'N/A'}{' '}
                          → $
                          {report.resistancePrice
                            ? Number(report.resistancePrice).toLocaleString('en-US')
                            : 'N/A'}
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <strong>Fear &amp; Greed Index</strong>
                        </td>
                        <td className="text-end">
                          {sent.fearAndGreed
                            ? `${sent.fearAndGreed.value} (${sent.fearAndGreed.classification})`
                            : 'Neutral (50)'}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          <div className="modal-footer justify-content-between">
            <div className="d-flex flex-wrap gap-2">
              {report?.id && (
                <>
                  <Link
                    href={`/reports/${report.id}/print`}
                    onClick={onClose}
                    className="btn btn-sm btn-outline-secondary text-decoration-none"
                  >
                    🖨️ Printable PDF View
                  </Link>
                  <a
                    href={`/api/reports/${report.id}.json`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-sm btn-outline-secondary"
                  >
                    📥 JSON Export
                  </a>
                </>
              )}
            </div>

            <div className="d-flex gap-2">
              {sma200w.sma200w && (
                <button
                  type="button"
                  className="btn btn-sm btn-success fw-semibold"
                  onClick={handlePrefill200wBuyAlert}
                >
                  🔔 Buy Alert at 200W SMA ($
                  {Number(sma200w.sma200w).toLocaleString('en-US')})
                </button>
              )}
              <button
                type="button"
                className="btn btn-sm btn-secondary"
                onClick={onClose}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

CoinAnalysisModal.propTypes = {
  show: PropTypes.bool.isRequired,
  asset: PropTypes.shape({
    id: PropTypes.number,
    symbol: PropTypes.string,
    name: PropTypes.string,
  }),
  exchangeId: PropTypes.number,
  onClose: PropTypes.func.isRequired,
};
