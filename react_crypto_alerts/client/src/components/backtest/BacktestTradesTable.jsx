/**
 * @file Recorded Simulated Trade Fills & Audit Log Table
 * @description Displays entry/exit timestamps, prices, position quantity, fees,
 * net PnL ($ and %), and exit trigger badges (`TAKE_PROFIT`, `STOP_LOSS`, `SIGNAL_EXIT`, etc.).
 * @module components/backtest/BacktestTradesTable
 */

import PropTypes from 'prop-types';

function renderExitBadge(reason) {
  if (reason === 'TAKE_PROFIT') {
    return <span className="badge bg-success-subtle text-success border border-success-subtle">TAKE_PROFIT</span>;
  }
  if (reason === 'STOP_LOSS') {
    return <span className="badge bg-danger-subtle text-danger border border-danger-subtle">STOP_LOSS</span>;
  }
  if (reason === 'TRAILING_STOP') {
    return <span className="badge bg-warning-subtle text-warning border border-warning-subtle">TRAILING_STOP</span>;
  }
  return <span className="badge bg-info-subtle text-info border border-info-subtle">{reason || 'SIGNAL_EXIT'}</span>;
}

export default function BacktestTradesTable({ trades = [] }) {
  return (
    <div className="card shadow-sm">
      <div className="card-header bg-body-tertiary py-2 d-flex justify-content-between align-items-center">
        <h6 className="card-title fw-bold m-0 text-body">📜 Simulated Trade Fills</h6>
        <span className="badge bg-secondary-subtle text-secondary border">
          {trades.length} Closed Trades
        </span>
      </div>
      <div className="table-responsive" style={{ maxHeight: '300px' }}>
        <table className="table table-sm table-hover align-middle mb-0 small">
          <thead className="table-light sticky-top">
            <tr>
              <th className="ps-3">#</th>
              <th>Pair</th>
              <th>Entry</th>
              <th>Exit</th>
              <th>Qty</th>
              <th>Fee</th>
              <th>Net PnL</th>
              <th className="text-end pe-3">Exit Trigger</th>
            </tr>
          </thead>
          <tbody>
            {trades.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center py-4 text-muted">
                  No closed trades were generated under the selected parameters.
                </td>
              </tr>
            ) : (
              trades.map((t) => {
                const isWin = Number(t.netPnlUsd) >= 0;
                return (
                  <tr key={t.id}>
                    <td className="ps-3 text-secondary">#{t.id}</td>
                    <td className="fw-semibold">{t.symbol}</td>
                    <td>
                      <div>${Number(t.entryPrice).toLocaleString('en-US')}</div>
                      <small className="text-secondary" style={{ fontSize: '0.68rem' }}>
                        {t.entryTime ? new Date(t.entryTime).toLocaleDateString() : ''}
                      </small>
                    </td>
                    <td>
                      <div>${Number(t.exitPrice).toLocaleString('en-US')}</div>
                      <small className="text-secondary" style={{ fontSize: '0.68rem' }}>
                        {t.exitTime ? new Date(t.exitTime).toLocaleDateString() : ''}
                      </small>
                    </td>
                    <td>{t.qty}</td>
                    <td className="text-secondary">${Number(t.feeUsd).toFixed(2)}</td>
                    <td className={`fw-bold ${isWin ? 'text-success' : 'text-danger'}`}>
                      {isWin ? '+' : ''}${Number(t.netPnlUsd).toFixed(2)} ({isWin ? '+' : ''}
                      {Number(t.netPnlPct).toFixed(2)}%)
                    </td>
                    <td className="text-end pe-3">{renderExitBadge(t.exitReason)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

BacktestTradesTable.propTypes = {
  trades: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.number,
      symbol: PropTypes.string,
      entryTime: PropTypes.number,
      entryPrice: PropTypes.number,
      exitTime: PropTypes.number,
      exitPrice: PropTypes.number,
      qty: PropTypes.number,
      feeUsd: PropTypes.number,
      netPnlUsd: PropTypes.number,
      netPnlPct: PropTypes.number,
      exitReason: PropTypes.string,
    })
  ),
};
