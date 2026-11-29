/**
 * @file Printable / Save-as-PDF Deep Coin Analysis Report Page (`wouter` `/reports/:id/print` route)
 * @description Matches `crypto_alerts/views/report_print.ejs` 1:1 — fetches structured report JSON
 * via `GET /api/reports/:id.json` and renders:
 * 1. Report Header + Score Badge (`STRONG_BUY`, `BUY`, `NEUTRAL`, `SELL`, `STRONG_SELL`)
 * 2. 200-Week SMA Generational Value Buy Option Banner (`targetEntry`, `suggestedTakeProfit`, `suggestedStopLoss`)
 * 3. KPI Overview Grid (Current Price, Risk Rating, Technical Score, Sentiment Score)
 * 4. Executive Summary
 * 5. Quantitative Scorecard Factor Breakdown (Technical Factors 55%, Market Sentiment 30%, Macro Floor 200W 15%)
 * 6. Gemini AI Market Synthesis & Scenarios (Scorecard Evaluation, Bull Case Scenario, Bear Case Scenario, Tactical Recommendation)
 * 7. Macro & Moving Averages + Momentum & Volatility tables
 * @module pages/ReportPrintPage
 */

import { useState, useEffect } from 'react';
import { Link, useRoute } from 'wouter';
import { fetchAnalysisReportById } from '../api/cryptoAlertsApi.js';

function resolveSignalBadgeStyle(signal = 'NEUTRAL') {
  if (signal === 'STRONG_BUY') return { backgroundColor: '#198754', color: '#fff' };
  if (signal === 'BUY') return { backgroundColor: '#20c997', color: '#fff' };
  if (signal === 'NEUTRAL') return { backgroundColor: '#ffc107', color: '#212529' };
  if (signal === 'SELL') return { backgroundColor: '#fd7e14', color: '#fff' };
  return { backgroundColor: '#dc3545', color: '#fff' };
}

export default function ReportPrintPage() {
  const [, params] = useRoute('/reports/:id/print');
  const reportId = params?.id;

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);

  useEffect(() => {
    let isCancelled = false;

    async function loadReport() {
      if (!reportId) return;
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetchAnalysisReportById(reportId);
        if (!isCancelled) {
          setReport(res.report || null);
        }
      } catch (err) {
        if (!isCancelled) {
          setErrorMsg(
            err?.response?.data?.error || err.message || 'Analysis report not found'
          );
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    }

    loadReport();
    return () => {
      isCancelled = true;
    };
  }, [reportId]);

  const metrics = report?.metrics || {};
  const tech = metrics.technicals || {};
  const sma200w = metrics.sma200wEval || {};
  const sent = metrics.sentiment || {};
  const buyOpt = report?.buyOption || metrics.buyOption || null;
  const sc = report?.scorecardDetails || metrics.scorecardDetails || null;
  const ai = report?.aiCommentary || metrics.aiCommentary || null;

  return (
    <div className="container py-4">
      {/* Top Action Bar (Hidden in Print) */}
      <div className="d-flex justify-content-between align-items-center mb-4 no-print">
        <Link href="/" className="btn btn-sm btn-outline-secondary text-decoration-none">
          ← Back to Dashboard
        </Link>
        <div className="d-flex gap-2">
          {report?.id && (
            <a
              href={`/api/reports/${report.id}.json`}
              target="_blank"
              rel="noreferrer"
              className="btn btn-sm btn-outline-info"
            >
              📥 Download JSON
            </a>
          )}
          <button
            type="button"
            className="btn btn-sm btn-primary fw-semibold"
            onClick={() => {
              if (typeof window !== 'undefined' && typeof window.print === 'function') {
                window.print();
              }
            }}
          >
            <i className="bi bi-printer me-1" />
            Print / Save as PDF
          </button>
        </div>
      </div>

      {loading && (
        <div className="text-center py-5 text-secondary">
          <div className="spinner-border text-primary mb-2" role="status" />
          <div>Loading printable analysis report...</div>
        </div>
      )}

      {errorMsg && !loading && (
        <div className="alert alert-danger">{errorMsg}</div>
      )}

      {report && !loading && (
        <div
          className="card shadow-sm p-4 mx-auto"
          style={{ maxWidth: '900px', borderRadius: '12px' }}
        >
          {/* 1. Report Header */}
          <div className="d-flex flex-wrap justify-content-between align-items-center border-bottom pb-4 mb-4">
            <div>
              <h1 className="h2 fw-bold mb-1">
                {report.symbol} Deep Asset Analysis
              </h1>
              <p className="text-secondary mb-0">
                {report.name} • Report #{report.id} • Generated{' '}
                {report.createdAt
                  ? new Date(report.createdAt).toLocaleString()
                  : new Date().toLocaleString()}
              </p>
            </div>
            <div className="text-end">
              <div
                style={{
                  ...resolveSignalBadgeStyle(report.overallSignal),
                  fontSize: '2.1rem',
                  fontWeight: 800,
                  padding: '8px 22px',
                  borderRadius: '12px',
                  display: 'inline-block',
                }}
              >
                {report.overallScore}
                <span style={{ fontSize: '1.1rem', fontWeight: 'normal' }}>/100</span>
              </div>
              <div
                className="mt-1 fw-bold text-uppercase"
                style={{ letterSpacing: '1px' }}
              >
                {(report.overallSignal || '').replace('_', ' ')}
              </div>
            </div>
          </div>

          {/* 2. 200-Week SMA Generational Value Buy Option Banner */}
          {buyOpt && buyOpt.eligible && (
            <div
              className="p-3 mb-4 rounded text-white"
              style={{
                background: 'linear-gradient(135deg, #198754 0%, #157347 100%)',
              }}
            >
              <div className="d-flex align-items-center mb-2">
                <h4 className="mb-0 fw-bold">
                  {buyOpt.badge || '💎 Generational Value Buy (<= 200W SMA)'}
                </h4>
              </div>
              <p className="mb-2">{buyOpt.rationale}</p>
              <div className="row g-2 mt-2 pt-2 border-top border-white-50">
                <div className="col-sm-4">
                  <strong>Target Entry:</strong> $
                  {Number(buyOpt.targetEntry || 0).toLocaleString('en-US')}
                </div>
                <div className="col-sm-4">
                  <strong>Take Profit:</strong> $
                  {Number(buyOpt.suggestedTakeProfit || 0).toLocaleString('en-US')}
                </div>
                <div className="col-sm-4">
                  <strong>Stop-Loss:</strong> $
                  {Number(buyOpt.suggestedStopLoss || 0).toLocaleString('en-US')}
                </div>
              </div>
            </div>
          )}

          {/* 3. KPI Overview Grid */}
          <div className="row g-3 mb-4 text-center">
            <div className="col-md-3 col-6">
              <div className="p-3 border rounded bg-body-tertiary">
                <div
                  className="text-secondary text-uppercase"
                  style={{ fontSize: '0.82rem', letterSpacing: '0.5px' }}
                >
                  Current Price
                </div>
                <div className="fs-4 fw-bold text-body">
                  ${Number(report.currentPrice || 0).toLocaleString('en-US')}
                </div>
              </div>
            </div>
            <div className="col-md-3 col-6">
              <div className="p-3 border rounded bg-body-tertiary">
                <div
                  className="text-secondary text-uppercase"
                  style={{ fontSize: '0.82rem', letterSpacing: '0.5px' }}
                >
                  Risk Rating
                </div>
                <div className="fs-4 fw-bold text-primary">{report.riskLevel}</div>
              </div>
            </div>
            <div className="col-md-3 col-6">
              <div className="p-3 border rounded bg-body-tertiary">
                <div
                  className="text-secondary text-uppercase"
                  style={{ fontSize: '0.82rem', letterSpacing: '0.5px' }}
                >
                  Technical Score
                </div>
                <div className="fs-4 fw-bold text-info">
                  {report.technicalScore}/100
                </div>
              </div>
            </div>
            <div className="col-md-3 col-6">
              <div className="p-3 border rounded bg-body-tertiary">
                <div
                  className="text-secondary text-uppercase"
                  style={{ fontSize: '0.82rem', letterSpacing: '0.5px' }}
                >
                  Sentiment Score
                </div>
                <div className="fs-4 fw-bold text-warning">
                  {report.sentimentScore}/100
                </div>
              </div>
            </div>
          </div>

          {/* 4. Executive Summary */}
          <div className="card mb-4 border bg-body-tertiary">
            <div className="card-body">
              <h5 className="fw-bold mb-3">
                <i className="bi bi-card-text text-primary me-2" />
                Executive Summary
              </h5>
              <p className="mb-0" style={{ whiteSpace: 'pre-line', lineHeight: 1.6 }}>
                {report.summaryText}
              </p>
            </div>
          </div>

          {/* 5. Quantitative Scorecard Factor Breakdown (Matches analyze_prev.pdf Page 2) */}
          {sc && (
            <div className="card mb-4 shadow-sm">
              <div className="card-header bg-body-tertiary fw-bold d-flex justify-content-between align-items-center py-3">
                <span>
                  <i className="bi bi-clipboard2-data-fill text-primary me-2" />
                  Scorecard Factor Breakdown
                </span>
                <span className="badge bg-primary-subtle text-primary border border-primary-subtle">
                  Weighted Model
                </span>
              </div>
              <div className="card-body">
                <div className="row g-3">
                  {/* Technical Factor Column */}
                  <div className="col-md-4">
                    <div className="p-3 rounded border bg-body-tertiary h-100">
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <span className="fw-bold text-body">Technical Factors</span>
                        <span className="badge bg-info-subtle text-info fw-bold">
                          {sc.technicalBreakdown?.score ?? report.technicalScore}/100
                        </span>
                      </div>
                      <div className="small text-secondary mb-2">
                        Weight: <strong>{sc.weights?.technical || '55%'}</strong>
                      </div>
                      <ul className="list-unstyled small mb-0">
                        <li className="py-1 border-bottom d-flex justify-content-between">
                          <span className="text-secondary">Trend (SMA50/200):</span>
                          <strong>
                            {(sc.technicalBreakdown?.trend || 'NEUTRAL').replace(/_/g, ' ')}
                          </strong>
                        </li>
                        <li className="py-1 border-bottom d-flex justify-content-between">
                          <span className="text-secondary">RSI (14) State:</span>
                          <strong>{sc.technicalBreakdown?.rsiStatus || 'N/A'}</strong>
                        </li>
                        <li className="py-1 border-bottom d-flex justify-content-between">
                          <span className="text-secondary">MACD Signal:</span>
                          <strong>
                            {(sc.technicalBreakdown?.macdStatus || 'N/A').replace(/_/g, ' ')}
                          </strong>
                        </li>
                        <li className="py-1 d-flex justify-content-between">
                          <span className="text-secondary">Band Position:</span>
                          <strong>
                            {(
                              sc.technicalBreakdown?.bollingerBandPosition || 'MID_CHANNEL'
                            ).replace(/_/g, ' ')}
                          </strong>
                        </li>
                      </ul>
                    </div>
                  </div>

                  {/* Sentiment Factor Column */}
                  <div className="col-md-4">
                    <div className="p-3 rounded border bg-body-tertiary h-100">
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <span className="fw-bold text-body">Market Sentiment</span>
                        <span className="badge bg-warning-subtle text-warning-emphasis fw-bold">
                          {sc.sentimentBreakdown?.score ?? report.sentimentScore}/100
                        </span>
                      </div>
                      <div className="small text-secondary mb-2">
                        Weight: <strong>{sc.weights?.sentiment || '30%'}</strong>
                      </div>
                      <ul className="list-unstyled small mb-0">
                        <li className="py-1 border-bottom d-flex justify-content-between">
                          <span className="text-secondary">Fear &amp; Greed Index:</span>
                          <strong>
                            {sc.sentimentBreakdown?.fearAndGreedValue ?? 50}/100
                          </strong>
                        </li>
                        <li className="py-1 border-bottom d-flex justify-content-between">
                          <span className="text-secondary">Market Mood:</span>
                          <strong>
                            {sc.sentimentBreakdown?.classification || 'Neutral'}
                          </strong>
                        </li>
                        <li className="py-1 d-flex justify-content-between">
                          <span className="text-secondary">24h Momentum:</span>
                          <strong
                            className={
                              (sc.sentimentBreakdown?.momentum24hPct || 0) >= 0
                                ? 'text-success'
                                : 'text-danger'
                            }
                          >
                            {(sc.sentimentBreakdown?.momentum24hPct || 0) >= 0 ? '+' : ''}
                            {sc.sentimentBreakdown?.momentum24hPct ?? 0}%
                          </strong>
                        </li>
                      </ul>
                    </div>
                  </div>

                  {/* Macro Floor Factor Column */}
                  <div className="col-md-4">
                    <div className="p-3 rounded border bg-body-tertiary h-100">
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <span className="fw-bold text-body">Macro Floor (200W)</span>
                        <span
                          className={`badge ${
                            sc.macroBreakdown?.isAtOrBelow200w
                              ? 'bg-success'
                              : 'bg-secondary'
                          } fw-bold`}
                        >
                          {sc.macroBreakdown?.isAtOrBelow200w ? 'VALUE FLOOR' : 'CYCLE'}
                        </span>
                      </div>
                      <div className="small text-secondary mb-2">
                        Weight: <strong>{sc.weights?.macroFloor || '15%'}</strong>
                      </div>
                      <ul className="list-unstyled small mb-0">
                        <li className="py-1 border-bottom d-flex justify-content-between">
                          <span className="text-secondary">200W SMA Floor:</span>
                          <strong>
                            {sc.macroBreakdown?.sma200w
                              ? `$${Number(sc.macroBreakdown.sma200w).toLocaleString('en-US')}`
                              : 'N/A'}
                          </strong>
                        </li>
                        <li className="py-1 border-bottom d-flex justify-content-between">
                          <span className="text-secondary">Distance from Floor:</span>
                          <strong
                            className={
                              sc.macroBreakdown?.isAtOrBelow200w ? 'text-success' : ''
                            }
                          >
                            {sc.macroBreakdown?.distancePct !== null &&
                            sc.macroBreakdown?.distancePct !== undefined
                              ? `${
                                  sc.macroBreakdown.distancePct > 0 ? '+' : ''
                                }${sc.macroBreakdown.distancePct}%`
                              : 'N/A'}
                          </strong>
                        </li>
                        <li className="py-1 d-flex justify-content-between">
                          <span className="text-secondary">Discount Status:</span>
                          <strong>
                            {sc.macroBreakdown?.isAtOrBelow200w
                              ? 'Historical Floor'
                              : sc.macroBreakdown?.isApproaching200w
                                ? 'Approaching'
                                : 'Standard'}
                          </strong>
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 6. Gemini AI Market Synthesis & Scenarios (Matches analyze_prev.pdf Page 2 & 3) */}
          {ai && (
            <div className="card mb-4 border-primary-subtle shadow-sm">
              <div className="card-header bg-body-tertiary fw-bold d-flex justify-content-between align-items-center py-3 border-bottom">
                <span className="text-primary">
                  <i className="bi bi-robot text-primary me-2" />
                  Gemini AI Market Synthesis &amp; Scenarios
                </span>
                {ai.modelUsed && (
                  <span className="badge bg-primary text-white">{ai.modelUsed}</span>
                )}
              </div>
              <div className="card-body">
                {ai.scorecardSummary && (
                  <div className="mb-3">
                    <strong
                      className="text-body d-block mb-1 small text-uppercase"
                      style={{ letterSpacing: '0.5px' }}
                    >
                      Scorecard Evaluation
                    </strong>
                    <p
                      className="small text-secondary mb-0"
                      style={{ lineHeight: 1.6 }}
                    >
                      {ai.scorecardSummary}
                    </p>
                  </div>
                )}

                <div className="row g-3 mb-3">
                  {ai.bullScenario && (
                    <div className="col-md-6">
                      <div className="p-3 rounded border border-success-subtle bg-body-tertiary h-100">
                        <div className="fw-bold text-success mb-1">
                          <i className="bi bi-arrow-up-circle me-1" />
                          Bull Case Scenario
                        </div>
                        <p
                          className="small text-secondary mb-0"
                          style={{ lineHeight: 1.5 }}
                        >
                          {ai.bullScenario}
                        </p>
                      </div>
                    </div>
                  )}
                  {ai.bearScenario && (
                    <div className="col-md-6">
                      <div className="p-3 rounded border border-danger-subtle bg-body-tertiary h-100">
                        <div className="fw-bold text-danger mb-1">
                          <i className="bi bi-arrow-down-circle me-1" />
                          Bear Case Scenario
                        </div>
                        <p
                          className="small text-secondary mb-0"
                          style={{ lineHeight: 1.5 }}
                        >
                          {ai.bearScenario}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {ai.recommendation && (
                  <div className="p-3 rounded border border-primary-subtle bg-body-tertiary">
                    <strong className="text-primary d-block mb-1 small text-uppercase">
                      <i className="bi bi-lightning-charge me-1" />
                      Tactical Recommendation
                    </strong>
                    <p
                      className="small mb-0 text-body"
                      style={{ lineHeight: 1.6 }}
                    >
                      {ai.recommendation}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 7. Macro & Technical Indicators Breakdown Tables */}
          <div className="row g-4 mb-4">
            <div className="col-md-6">
              <div className="card h-100">
                <div className="card-header fw-bold">
                  <i className="bi bi-graph-up text-success me-2" />
                  Macro &amp; Moving Averages
                </div>
                <div className="card-body p-0">
                  <table className="table table-sm mb-0">
                    <tbody>
                      <tr>
                        <td className="ps-3 text-secondary">200-Week SMA</td>
                        <td className="text-end pe-3 fw-bold">
                          {sma200w.sma200w ? (
                            <>
                              ${Number(sma200w.sma200w).toLocaleString('en-US')}
                              <span
                                className={`badge ${
                                  sma200w.isAtOrBelow200w
                                    ? 'bg-success'
                                    : 'bg-secondary'
                                } ms-1`}
                              >
                                {sma200w.distancePct}%
                              </span>
                            </>
                          ) : (
                            <span className="badge bg-secondary-subtle text-secondary fw-normal">
                              {sma200w.reason || 'Insufficient data (<200w)'}
                            </span>
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td className="ps-3 text-secondary">50-Day SMA</td>
                        <td className="text-end pe-3 fw-bold">
                          {tech.sma50
                            ? `$${Number(Number(tech.sma50).toFixed(2)).toLocaleString('en-US')}`
                            : 'Insufficient data (<50d)'}
                        </td>
                      </tr>
                      <tr>
                        <td className="ps-3 text-secondary">200-Day SMA</td>
                        <td className="text-end pe-3 fw-bold">
                          {tech.sma200
                            ? `$${Number(Number(tech.sma200).toFixed(2)).toLocaleString('en-US')}`
                            : tech.reasons?.sma200d || 'Insufficient data (<200d)'}
                        </td>
                      </tr>
                      <tr>
                        <td className="ps-3 text-secondary">Support (BB Lower)</td>
                        <td className="text-end pe-3 fw-bold text-success">
                          {report.supportPrice
                            ? `$${Number(report.supportPrice).toLocaleString('en-US')}`
                            : 'N/A'}
                        </td>
                      </tr>
                      <tr>
                        <td className="ps-3 text-secondary">Resistance (BB Upper)</td>
                        <td className="text-end pe-3 fw-bold text-danger">
                          {report.resistancePrice
                            ? `$${Number(report.resistancePrice).toLocaleString('en-US')}`
                            : 'N/A'}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="col-md-6">
              <div className="card h-100">
                <div className="card-header fw-bold">
                  <i className="bi bi-activity text-info me-2" />
                  Momentum &amp; Volatility
                </div>
                <div className="card-body p-0">
                  <table className="table table-sm mb-0">
                    <tbody>
                      <tr>
                        <td className="ps-3 text-secondary">RSI (14)</td>
                        <td className="text-end pe-3 fw-bold">
                          {tech.rsi14 !== null && tech.rsi14 !== undefined
                            ? tech.rsi14
                            : 'N/A'}
                        </td>
                      </tr>
                      <tr>
                        <td className="ps-3 text-secondary">MACD Histogram</td>
                        <td className="text-end pe-3 fw-bold">
                          {tech.macd ? tech.macd.histogram : 'N/A'}
                        </td>
                      </tr>
                      <tr>
                        <td className="ps-3 text-secondary">Bollinger Squeeze</td>
                        <td className="text-end pe-3 fw-bold">
                          {tech.bollingerBands?.isSqueeze ? 'YES (Impending)' : 'NO'}
                        </td>
                      </tr>
                      <tr>
                        <td className="ps-3 text-secondary">Average True Range (ATR)</td>
                        <td className="text-end pe-3 fw-bold">
                          {tech.atr
                            ? `$${Number(tech.atr).toLocaleString('en-US')}`
                            : 'N/A'}
                        </td>
                      </tr>
                      <tr>
                        <td className="ps-3 text-secondary">Fear &amp; Greed Index</td>
                        <td className="text-end pe-3 fw-bold">
                          {sent.fearAndGreed
                            ? `${sent.fearAndGreed.value} (${sent.fearAndGreed.classification})`
                            : 'N/A'}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          <div className="text-center text-secondary small pt-3 border-top">
            CryptoAlerts Deep Market Intelligence • Not financial advice. For informational &amp;
            automated trading alert configuration only.
          </div>
        </div>
      )}
    </div>
  );
}
