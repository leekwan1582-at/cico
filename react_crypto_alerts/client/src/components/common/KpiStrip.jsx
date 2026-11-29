/**
 * @file KPI Ticker Cards Strip Component
 * @description Displays the user's cryptocurrency watchlist ticker cards with live D1 close price,
 * 24h percentage change, portfolio holdings & unrealised P/L badges, chart asset selection,
 * and the "🔍 Analyze" trigger button for Coin Deep Analysis & 200W SMA Generational Value Buy check.
 * @module components/common/KpiStrip
 */

import { useAtomValue, useSetAtom } from 'jotai';
import PropTypes from 'prop-types';
import {
  assetsAtom,
  portfolioSummaryAtom,
  kpiMetricsAtom,
  priceFlashMapAtom,
  selectedAssetIdAtom,
} from '../../atoms/cryptoAlertsAtoms.js';

function resolveAssetBadge(symbol = '') {
  const upper = symbol.toUpperCase();
  if (upper.includes('BTC')) return { iconClass: 'asset-icon-btc', iconSymbol: '₿' };
  if (upper.includes('ETH')) return { iconClass: 'asset-icon-eth', iconSymbol: 'Ξ' };
  if (upper.includes('SOL')) return { iconClass: 'asset-icon-sol', iconSymbol: '◎' };
  if (upper.includes('XRP')) return { iconClass: 'asset-icon-btc', iconSymbol: '✕' };
  if (upper.includes('ADA')) return { iconClass: 'asset-icon-eth', iconSymbol: '₳' };
  if (upper.includes('DOGE')) return { iconClass: 'asset-icon-sol', iconSymbol: 'Ð' };
  return { iconClass: 'asset-icon-generic', iconSymbol: '◈' };
}

function formatPrice(val) {
  const num = Number(val) || 0;
  return num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: num < 1 ? 4 : 2,
  });
}

export default function KpiStrip({ onAnalyzeAsset, onOpenWatchlist }) {
  const assets = useAtomValue(assetsAtom);
  const portfolioSummary = useAtomValue(portfolioSummaryAtom);
  const kpiMetrics = useAtomValue(kpiMetricsAtom);
  const priceFlashMap = useAtomValue(priceFlashMapAtom);
  const setSelectedAssetId = useSetAtom(selectedAssetIdAtom);

  const colClass =
    assets.length <= 3
      ? 'col-lg-4 col-md-6 col-12'
      : 'col-xl-3 col-lg-4 col-md-6 col-12';

  const plVal = portfolioSummary.totalPl || 0;
  const plPct = portfolioSummary.totalPlPct || 0;
  const plSign = plVal >= 0 ? '+' : '-';
  const plBadgeClass =
    plVal >= 0
      ? 'bg-success-subtle text-success border-success-subtle'
      : 'bg-danger-subtle text-danger border-danger-subtle';

  return (
    <section aria-label="Market Watchlist and Portfolio KPI Strip">
      {/* Top Summary Bar */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div className="d-flex flex-wrap align-items-center gap-2">
          <h5 className="fw-bold m-0 text-body">Market Watchlist &amp; Portfolio</h5>
          <span className="badge bg-primary-subtle text-primary border">
            {kpiMetrics.totalPairs} Assets
          </span>
          <span className="badge bg-success-subtle text-success border">
            {kpiMetrics.activeAlertsCount} Active Alerts
          </span>
          {kpiMetrics.triggeredAlertsCount > 0 && (
            <span className="badge bg-danger-subtle text-danger border">
              {kpiMetrics.triggeredAlertsCount} Triggered
            </span>
          )}

          {portfolioSummary.hasHoldings && (
            <>
              <span className="badge bg-info-subtle text-info border">
                Portfolio: ${Number(portfolioSummary.totalValue.toFixed(2)).toLocaleString('en-US')}
              </span>
              <span className={`badge ${plBadgeClass} border small`}>
                Unrealised P/L: {plSign}$
                {Number(Math.abs(plVal).toFixed(2)).toLocaleString('en-US')} (
                {plVal >= 0 ? '+' : ''}
                {plPct.toFixed(2)}%)
              </span>
            </>
          )}
        </div>

        <div className="d-flex align-items-center gap-2">
          <button
            type="button"
            className="btn btn-sm btn-outline-primary shadow-sm d-flex align-items-center gap-1"
            onClick={onOpenWatchlist}
          >
            <span>🪙</span>
            <span>Manage Watchlist &amp; Holdings</span>
          </button>
        </div>
      </div>

      {/* Asset Ticker Cards Grid */}
      <div className="row g-3 mb-4">
        {assets.map((asset) => {
          const { iconClass, iconSymbol } = resolveAssetBadge(asset.symbol);
          const isPinned = Boolean(asset.is_pinned);
          const hasHolding =
            asset.holding_qty !== null &&
            asset.holding_qty !== undefined &&
            Number(asset.holding_qty) > 0;

          const flashDir = priceFlashMap[asset.symbol];
          const flashClass =
            flashDir === 'up'
              ? 'price-flash-up'
              : flashDir === 'down'
                ? 'price-flash-down'
                : '';

          const pctNum =
            asset.change_24h_pct !== null && asset.change_24h_pct !== undefined
              ? Number(asset.change_24h_pct)
              : null;

          const currentPrice = Number(asset.last_d1_close) || 0;
          const holdingQty = hasHolding ? Number(asset.holding_qty) : 0;
          const avgCost =
            asset.avg_cost !== null && asset.avg_cost !== undefined
              ? Number(asset.avg_cost)
              : null;

          const positionValue = holdingQty * currentPrice;
          const costBasis = avgCost && avgCost > 0 ? holdingQty * avgCost : null;
          const unrealisedPl =
            asset.unrealised_pl !== undefined && asset.unrealised_pl !== null
              ? Number(asset.unrealised_pl)
              : costBasis !== null
                ? positionValue - costBasis
                : null;
          const unrealisedPlPct =
            asset.unrealised_pl_pct !== undefined && asset.unrealised_pl_pct !== null
              ? Number(asset.unrealised_pl_pct)
              : costBasis && costBasis > 0
                ? ((positionValue - costBasis) / costBasis) * 100
                : null;

          return (
            <div key={asset.id} className={colClass}>
              <div
                className={`card h-100 shadow-sm ${
                  isPinned ? 'border border-warning border-2' : 'border-0'
                } ${flashClass}`}
              >
                <div className="card-body p-3">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <div
                      className="d-flex align-items-center gap-2"
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedAssetId(asset.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') setSelectedAssetId(asset.id);
                      }}
                      title={`Load ${asset.symbol} in Candlestick Chart`}
                    >
                      <span className={iconClass}>{iconSymbol}</span>
                      <div>
                        <div className="d-flex align-items-center gap-1">
                          <span className="fw-bold text-body">{asset.symbol}</span>
                          {isPinned && (
                            <span className="text-warning small" title="Pinned Favourite">
                              ★
                            </span>
                          )}
                        </div>
                        <small
                          className="text-secondary d-block"
                          style={{ fontSize: '0.75rem' }}
                        >
                          {asset.name}
                        </small>
                      </div>
                    </div>
                    <span className="badge bg-secondary-subtle text-secondary border small">
                      D1 Close
                    </span>
                  </div>

                  {/* Current D1 Price & 24h % Change */}
                  <div className="d-flex align-items-baseline justify-content-between mt-3">
                    <h3 className="card-title fw-bold text-body m-0">
                      ${formatPrice(asset.last_d1_close)}
                    </h3>
                    {pctNum !== null && !Number.isNaN(pctNum) ? (
                      <span
                        className={`small fw-bold ${
                          pctNum >= 0 ? 'text-success' : 'text-danger'
                        }`}
                      >
                        {pctNum >= 0 ? '+' : ''}
                        {pctNum.toFixed(2)}%
                      </span>
                    ) : (
                      <span className="small text-success fw-semibold">● Live D1</span>
                    )}
                  </div>

                  {/* Portfolio Holdings & Unrealised P/L Section */}
                  {hasHolding && (
                    <div className="mt-2 pt-2 border-top border-secondary-subtle small bg-body-tertiary p-2 rounded">
                      <div className="d-flex justify-content-between align-items-center">
                        <span className="text-secondary">Holding:</span>
                        <span className="fw-semibold text-body">
                          {holdingQty} {(asset.symbol || '').split('/')[0]}
                        </span>
                      </div>
                      {avgCost !== null && avgCost > 0 && (
                        <>
                          <div className="d-flex justify-content-between align-items-center">
                            <span className="text-secondary">Avg Cost:</span>
                            <span className="text-body">
                              ${Number(avgCost.toFixed(2)).toLocaleString('en-US')}
                            </span>
                          </div>
                          {unrealisedPl !== null && (
                            <div className="d-flex justify-content-between align-items-center mt-1">
                              <span className="text-secondary">Unrealised P/L:</span>
                              <span
                                className={`fw-bold ${
                                  unrealisedPl >= 0 ? 'text-success' : 'text-danger'
                                }`}
                              >
                                {unrealisedPl >= 0 ? '+' : '-'}$
                                {Number(Math.abs(unrealisedPl).toFixed(2)).toLocaleString(
                                  'en-US'
                                )}
                                {unrealisedPlPct !== null && (
                                  <>
                                    {' '}
                                    ({unrealisedPl >= 0 ? '+' : ''}
                                    {unrealisedPlPct.toFixed(2)}%)
                                  </>
                                )}
                              </span>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}

                  {/* Footer: Rank, Deep Analysis Button & Last Synced */}
                  <div className="d-flex justify-content-between align-items-center mt-3 pt-2 border-top border-secondary-subtle">
                    <span
                      className="badge bg-secondary-subtle text-secondary"
                      style={{ fontSize: '0.68rem' }}
                    >
                      Rank #{asset.sort_order || 1}
                    </span>
                    <div className="d-flex align-items-center gap-2">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-primary py-0 px-2 btn-deep-analysis"
                        style={{ fontSize: '0.75rem' }}
                        onClick={() => {
                          if (typeof onAnalyzeAsset === 'function') {
                            onAnalyzeAsset(asset);
                          }
                        }}
                        title={`Run Deep Coin Analysis & 200W SMA Floor Check for ${asset.symbol}`}
                      >
                        🔍 Analyze
                      </button>
                      <small
                        className="text-secondary"
                        style={{ fontSize: '0.72rem' }}
                      >
                        {asset.last_updated
                          ? String(asset.last_updated).replace('T', ' ').slice(11, 16)
                          : 'Live'}
                      </small>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

KpiStrip.propTypes = {
  onAnalyzeAsset: PropTypes.func,
  onOpenWatchlist: PropTypes.func,
};
