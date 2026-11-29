/**
 * @file 12-Card Quantitative Performance KPI Ribbon
 * @description Displays Gunbot Quant backtest metrics: Net Profit, Buy & Hold Alpha,
 * Final Equity, Win Rate, Profit Factor, Max Drawdown, Sharpe/Sortino Ratios, Expectancy,
 * Total Closed Trades, Market Exposure, and Exchange Fees Paid.
 * @module components/backtest/BacktestKpiGrid
 */

import PropTypes from 'prop-types';

export default function BacktestKpiGrid({ metrics }) {
  if (!metrics) return null;

  const isProfit = Number(metrics.netProfitUsd) >= 0;
  const isAlphaPositive = Number(metrics.alphaPct) >= 0;

  const cards = [
    {
      label: 'Net Profit / ROI',
      value: `${isProfit ? '+' : ''}$${Number(metrics.netProfitUsd || 0).toLocaleString('en-US')}`,
      sub: `${isProfit ? '+' : ''}${Number(metrics.netRoiPct || 0).toFixed(2)}%`,
      colorClass: isProfit ? 'text-success' : 'text-danger',
    },
    {
      label: 'Buy & Hold / Alpha',
      value: `${Number(metrics.buyHoldRoiPct || 0) >= 0 ? '+' : ''}${Number(
        metrics.buyHoldRoiPct || 0
      ).toFixed(2)}%`,
      sub: `Alpha: ${isAlphaPositive ? '+' : ''}${Number(metrics.alphaPct || 0).toFixed(2)}%`,
      colorClass: isAlphaPositive ? 'text-success' : 'text-warning',
    },
    {
      label: 'Final Equity',
      value: `$${Number(metrics.finalEquity || 0).toLocaleString('en-US')}`,
      sub: `Start: $${Number(metrics.initialCapital || 0).toLocaleString('en-US')}`,
      colorClass: 'text-body',
    },
    {
      label: 'Win Rate',
      value: `${Number(metrics.winRatePct || 0).toFixed(1)}%`,
      sub: `${metrics.winningTrades || 0} / ${metrics.totalTrades || 0} wins`,
      colorClass: Number(metrics.winRatePct) >= 50 ? 'text-success' : 'text-warning',
    },
    {
      label: 'Profit Factor',
      value: Number(metrics.profitFactor || 0).toFixed(2),
      sub: 'Gross Win / Loss',
      colorClass: Number(metrics.profitFactor) >= 1.5 ? 'text-success' : 'text-info',
    },
    {
      label: 'Max Drawdown',
      value: `-${Number(metrics.maxDrawdownPct || 0).toFixed(2)}%`,
      sub: `-$${Number(metrics.maxDrawdownUsd || 0).toLocaleString('en-US')}`,
      colorClass: 'text-danger',
    },
    {
      label: 'Sharpe Ratio',
      value: Number(metrics.sharpeRatio || 0).toFixed(2),
      sub: 'Risk-adjusted',
      colorClass: Number(metrics.sharpeRatio) >= 1 ? 'text-success' : 'text-secondary',
    },
    {
      label: 'Sortino Ratio',
      value: Number(metrics.sortinoRatio || 0).toFixed(2),
      sub: 'Downside risk',
      colorClass: Number(metrics.sortinoRatio) >= 1.3 ? 'text-success' : 'text-secondary',
    },
    {
      label: 'Expectancy / Trade',
      value: `${Number(metrics.expectancyUsd) >= 0 ? '+' : ''}$${Number(
        metrics.expectancyUsd || 0
      ).toFixed(2)}`,
      sub: 'Mean PnL per fill',
      colorClass: Number(metrics.expectancyUsd) >= 0 ? 'text-success' : 'text-danger',
    },
    {
      label: 'Total Closed Trades',
      value: String(metrics.totalTrades || 0),
      sub: 'Round-trip fills',
      colorClass: 'text-primary',
    },
    {
      label: 'Market Exposure',
      value: `${Number(metrics.exposurePct || 0).toFixed(1)}%`,
      sub: 'Bars in position',
      colorClass: 'text-info',
    },
    {
      label: 'Total Fees Paid',
      value: `$${Number(metrics.totalFeesUsd || 0).toLocaleString('en-US')}`,
      sub: 'Maker/taker drag',
      colorClass: 'text-secondary',
    },
  ];

  return (
    <div className="row g-2 mb-3">
      {cards.map((card) => (
        <div key={card.label} className="col-6 col-sm-4 col-xl-3">
          <div className="card shadow-sm h-100">
            <div className="card-body p-2">
              <small className="text-secondary d-block" style={{ fontSize: '0.72rem' }}>
                {card.label}
              </small>
              <div className={`fw-bold fs-6 ${card.colorClass}`}>{card.value}</div>
              <small className="text-secondary" style={{ fontSize: '0.7rem' }}>
                {card.sub}
              </small>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

BacktestKpiGrid.propTypes = {
  metrics: PropTypes.shape({
    initialCapital: PropTypes.number,
    finalEquity: PropTypes.number,
    netProfitUsd: PropTypes.number,
    netRoiPct: PropTypes.number,
    buyHoldRoiPct: PropTypes.number,
    alphaPct: PropTypes.number,
    winRatePct: PropTypes.number,
    profitFactor: PropTypes.number,
    maxDrawdownPct: PropTypes.number,
    maxDrawdownUsd: PropTypes.number,
    sharpeRatio: PropTypes.number,
    sortinoRatio: PropTypes.number,
    expectancyUsd: PropTypes.number,
    totalTrades: PropTypes.number,
    winningTrades: PropTypes.number,
    exposurePct: PropTypes.number,
    totalFeesUsd: PropTypes.number,
  }),
};
