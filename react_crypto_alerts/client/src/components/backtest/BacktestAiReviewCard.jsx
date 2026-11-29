/**
 * @file Gunbot Agents AI Strategy Review Card
 * @description Displays Gemini AI or deterministic quant synthesis explaining
 * Regime Fit, Risk & Drawdown Diagnosis, and Parameter Tuning Suggestions.
 * @module components/backtest/BacktestAiReviewCard
 */

import PropTypes from 'prop-types';

export default function BacktestAiReviewCard({ aiComparison }) {
  if (!aiComparison) return null;

  return (
    <div className="card shadow-sm mb-3 border-primary-subtle">
      <div className="card-header bg-body-tertiary py-2 d-flex justify-content-between align-items-center">
        <strong className="text-primary small">🤖 Gunbot Agents — AI Strategy Review</strong>
        <span className="badge bg-primary-subtle text-primary border border-primary-subtle">
          {aiComparison.modelUsed || 'Quant Review'}
        </span>
      </div>
      <div className="card-body p-3 small">
        <div className="row g-2">
          <div className="col-md-4">
            <div className="p-2 border rounded bg-body-tertiary h-100">
              <strong className="d-block text-info mb-1">📊 Market Regime Fit</strong>
              <span className="text-secondary">{aiComparison.regimeFit}</span>
            </div>
          </div>
          <div className="col-md-4">
            <div className="p-2 border rounded bg-body-tertiary h-100">
              <strong className="d-block text-warning mb-1">⚠️ Risk &amp; Drawdown</strong>
              <span className="text-secondary">{aiComparison.riskDiagnosis}</span>
            </div>
          </div>
          <div className="col-md-4">
            <div className="p-2 border rounded bg-body-tertiary h-100">
              <strong className="d-block text-success mb-1">🎛️ Parameter Tuning</strong>
              <span className="text-secondary">{aiComparison.tuningSuggestion}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

BacktestAiReviewCard.propTypes = {
  aiComparison: PropTypes.shape({
    isAiGenerated: PropTypes.bool,
    modelUsed: PropTypes.string,
    regimeFit: PropTypes.string,
    riskDiagnosis: PropTypes.string,
    tuningSuggestion: PropTypes.string,
  }),
};
