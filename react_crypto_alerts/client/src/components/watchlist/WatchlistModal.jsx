/**
 * @file Watchlist & Portfolio Holdings Manager Modal Component
 * @description Allows traders to search the verified Market Catalog (`/api/markets/catalog`),
 * add new cryptocurrency pairs (`POST /api/assets`), remove pairs (`DELETE /api/assets/:id`),
 * pin favourites & reorder cards (`POST /api/watchlist/reorder`), and save portfolio
 * `holding_qty` & `avg_cost` (`POST /api/watchlist/:id/portfolio`).
 * @module components/watchlist/WatchlistModal
 */

import { useState, useEffect, useCallback } from 'react';
import { useAtomValue } from 'jotai';
import PropTypes from 'prop-types';
import Swal from 'sweetalert2';
import { assetsAtom } from '../../atoms/cryptoAlertsAtoms.js';
import {
  fetchMarketCatalog,
  addWatchlistAsset,
  removeWatchlistAsset,
  reorderWatchlist,
  updatePortfolioHoldings,
} from '../../api/cryptoAlertsApi.js';

export default function WatchlistModal({ show, onClose, onWatchlistUpdated }) {
  const assets = useAtomValue(assetsAtom);
  const [activeTab, setActiveTab] = useState('watchlist');
  const [catalog, setCatalog] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [customSymbol, setCustomSymbol] = useState('');
  const [customName, setCustomName] = useState('');
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  // Local editable portfolio state keyed by asset.id
  const [holdingsDraft, setHoldingsDraft] = useState({});

  useEffect(() => {
    const draft = {};
    for (const a of assets) {
      draft[a.id] = {
        holding_qty: a.holding_qty !== null && a.holding_qty !== undefined ? a.holding_qty : '',
        avg_cost: a.avg_cost !== null && a.avg_cost !== undefined ? a.avg_cost : '',
      };
    }
    setHoldingsDraft(draft);
  }, [assets]);

  const loadCatalog = useCallback(async (query = '') => {
    setLoadingCatalog(true);
    try {
      const data = await fetchMarketCatalog(query);
      setCatalog(Array.isArray(data.catalog) ? data.catalog : []);
    } catch {
      // Non-blocking fallback
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    if (show && activeTab === 'catalog') {
      loadCatalog(searchQuery);
    }
  }, [show, activeTab, searchQuery, loadCatalog]);

  if (!show) return null;

  const handleAddPair = async (symbol, name) => {
    setErrorMsg(null);
    setSavingId(symbol);
    try {
      await addWatchlistAsset({ symbol, name });
      setCustomSymbol('');
      setCustomName('');
      if (typeof onWatchlistUpdated === 'function') {
        await onWatchlistUpdated();
      }
      if (activeTab === 'catalog') {
        await loadCatalog(searchQuery);
      }
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.error ||
          (typeof err?.response?.data === 'string' ? err.response.data : null) ||
          err.message ||
          'Failed to add pair'
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleRemovePair = async (asset) => {
    setErrorMsg(null);
    setSavingId(asset.id);
    try {
      await removeWatchlistAsset(asset.id);
      if (typeof onWatchlistUpdated === 'function') {
        await onWatchlistUpdated();
      }
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || 'Failed to remove asset');
    } finally {
      setSavingId(null);
    }
  };

  const handleTogglePin = async (asset) => {
    setErrorMsg(null);
    const updatedItems = assets.map((a, index) => ({
      assetId: a.id,
      sortOrder: a.sort_order || index + 1,
      isPinned: a.id === asset.id ? !a.is_pinned : Boolean(a.is_pinned),
    }));
    try {
      await reorderWatchlist(updatedItems);
      if (typeof onWatchlistUpdated === 'function') {
        await onWatchlistUpdated();
      }
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || 'Failed to update pin status');
    }
  };

  const handleMoveOrder = async (index, direction) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= assets.length) return;

    const reordered = [...assets];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);

    const payload = reordered.map((a, idx) => ({
      assetId: a.id,
      sortOrder: idx + 1,
      isPinned: Boolean(a.is_pinned),
    }));

    try {
      await reorderWatchlist(payload);
      if (typeof onWatchlistUpdated === 'function') {
        await onWatchlistUpdated();
      }
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || 'Failed to reorder watchlist');
    }
  };

  const handleSaveHoldings = async (assetId) => {
    setErrorMsg(null);
    setSavingId(assetId);
    try {
      const draft = holdingsDraft[assetId] || { holding_qty: '', avg_cost: '' };
      await updatePortfolioHoldings(assetId, {
        holding_qty: draft.holding_qty === '' ? null : Number(draft.holding_qty),
        avg_cost: draft.avg_cost === '' ? null : Number(draft.avg_cost),
      });
      if (typeof onWatchlistUpdated === 'function') {
        await onWatchlistUpdated();
      }
      if (typeof Swal?.fire === 'function') {
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: 'Portfolio holdings saved',
          showConfirmButton: false,
          timer: 2000,
        });
      }
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || 'Failed to save holdings');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div
      className="modal fade show d-block"
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="watchlistModalTitle"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.65)' }}
    >
      <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <div className="modal-content shadow-lg">
          <div className="modal-header bg-body-tertiary">
            <h5 className="modal-title fw-bold" id="watchlistModalTitle">
              🪙 Watchlist &amp; Portfolio Holdings Manager
            </h5>
            <button
              type="button"
              className="btn-close"
              aria-label="Close"
              onClick={onClose}
            />
          </div>

          <div className="modal-body">
            {errorMsg && (
              <div className="alert alert-danger py-2 small" role="alert">
                {errorMsg}
              </div>
            )}

            {/* Navigation Tabs */}
            <ul className="nav nav-tabs mb-3">
              <li className="nav-item">
                <button
                  type="button"
                  className={`nav-link ${activeTab === 'watchlist' ? 'active fw-semibold' : ''}`}
                  onClick={() => setActiveTab('watchlist')}
                >
                  📋 Active Watchlist &amp; Portfolio ({assets.length})
                </button>
              </li>
              <li className="nav-item">
                <button
                  type="button"
                  className={`nav-link ${activeTab === 'catalog' ? 'active fw-semibold' : ''}`}
                  onClick={() => setActiveTab('catalog')}
                >
                  🔎 Market Screener Catalog
                </button>
              </li>
            </ul>

            {activeTab === 'watchlist' && (
              <div>
                {/* Quick Custom Pair Form */}
                <form
                  className="row g-2 mb-3 p-2 border rounded bg-body-tertiary align-items-end"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (customSymbol && customName) {
                      handleAddPair(customSymbol, customName);
                    }
                  }}
                >
                  <div className="col-sm-4">
                    <label htmlFor="customPairSymbol" className="form-label small fw-semibold mb-1">
                      Pair Symbol (BASE/QUOTE)
                    </label>
                    <input
                      id="customPairSymbol"
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="e.g. XRP/USDT"
                      value={customSymbol}
                      onChange={(e) => setCustomSymbol(e.target.value.toUpperCase())}
                      required
                    />
                  </div>
                  <div className="col-sm-5">
                    <label htmlFor="customPairName" className="form-label small fw-semibold mb-1">
                      Asset Name
                    </label>
                    <input
                      id="customPairName"
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="e.g. Ripple"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-sm-3">
                    <button
                      type="submit"
                      className="btn btn-primary btn-sm w-100 fw-semibold"
                      disabled={savingId !== null}
                    >
                      ➕ Add Pair
                    </button>
                  </div>
                </form>

                {/* Active Watchlist & Portfolio Table */}
                <div className="table-responsive">
                  <table className="table table-sm align-middle">
                    <thead className="table-light">
                      <tr>
                        <th>Order</th>
                        <th>Pair</th>
                        <th>D1 Close</th>
                        <th>Holding Qty</th>
                        <th>Avg Cost ($)</th>
                        <th className="text-end">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {assets.map((asset, idx) => {
                        const draft = holdingsDraft[asset.id] || {
                          holding_qty: '',
                          avg_cost: '',
                        };
                        return (
                          <tr key={asset.id}>
                            <td>
                              <div className="btn-group btn-group-sm">
                                <button
                                  type="button"
                                  className="btn btn-outline-secondary py-0 px-1"
                                  disabled={idx === 0}
                                  onClick={() => handleMoveOrder(idx, -1)}
                                  title="Move Up"
                                >
                                  ↑
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-outline-secondary py-0 px-1"
                                  disabled={idx === assets.length - 1}
                                  onClick={() => handleMoveOrder(idx, 1)}
                                  title="Move Down"
                                >
                                  ↓
                                </button>
                                <button
                                  type="button"
                                  className={`btn py-0 px-1 ${
                                    asset.is_pinned ? 'btn-warning' : 'btn-outline-secondary'
                                  }`}
                                  onClick={() => handleTogglePin(asset)}
                                  title="Toggle Pin Favourite"
                                >
                                  ★
                                </button>
                              </div>
                            </td>
                            <td>
                              <strong className="d-block">{asset.symbol}</strong>
                              <small className="text-secondary">{asset.name}</small>
                            </td>
                            <td className="fw-semibold">
                              ${Number(asset.last_d1_close).toLocaleString('en-US')}
                            </td>
                            <td style={{ maxWidth: '110px' }}>
                              <input
                                type="number"
                                step="any"
                                min="0"
                                className="form-control form-control-sm"
                                placeholder="0.00"
                                aria-label={`Holding quantity for ${asset.symbol}`}
                                value={draft.holding_qty}
                                onChange={(e) =>
                                  setHoldingsDraft((prev) => ({
                                    ...prev,
                                    [asset.id]: {
                                      ...draft,
                                      holding_qty: e.target.value,
                                    },
                                  }))
                                }
                              />
                            </td>
                            <td style={{ maxWidth: '120px' }}>
                              <input
                                type="number"
                                step="any"
                                min="0"
                                className="form-control form-control-sm"
                                placeholder="0.00"
                                aria-label={`Average cost for ${asset.symbol}`}
                                value={draft.avg_cost}
                                onChange={(e) =>
                                  setHoldingsDraft((prev) => ({
                                    ...prev,
                                    [asset.id]: {
                                      ...draft,
                                      avg_cost: e.target.value,
                                    },
                                  }))
                                }
                              />
                            </td>
                            <td className="text-end">
                              <div className="d-inline-flex gap-1">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-success py-0 px-2"
                                  disabled={savingId === asset.id}
                                  onClick={() => handleSaveHoldings(asset.id)}
                                >
                                  💾 Save
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-danger py-0 px-2"
                                  disabled={savingId === asset.id}
                                  onClick={() => handleRemovePair(asset)}
                                >
                                  Remove
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === 'catalog' && (
              <div>
                <div className="mb-3">
                  <input
                    type="search"
                    className="form-control form-control-sm"
                    placeholder="Search verified pairs by symbol, name, or category (e.g. Layer 1, DeFi, SOL)..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                {loadingCatalog ? (
                  <div className="text-center py-4 text-secondary small">
                    Loading market catalog...
                  </div>
                ) : (
                  <div className="table-responsive" style={{ maxHeight: '360px' }}>
                    <table className="table table-sm table-hover align-middle">
                      <thead className="table-light">
                        <tr>
                          <th>Symbol</th>
                          <th>Name</th>
                          <th>Category</th>
                          <th className="text-end">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {catalog.map((item) => (
                          <tr key={item.symbol}>
                            <td className="fw-bold">{item.symbol}</td>
                            <td>{item.name}</td>
                            <td>
                              <span className="badge bg-secondary-subtle text-secondary border">
                                {item.category || 'Spot'}
                              </span>
                            </td>
                            <td className="text-end">
                              {item.is_on_watchlist ? (
                                <span className="badge bg-success-subtle text-success border">
                                  ✓ On Watchlist
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-primary py-0 px-2"
                                  disabled={savingId === item.symbol}
                                  onClick={() => handleAddPair(item.symbol, item.name)}
                                >
                                  ➕ Add
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-sm btn-secondary" onClick={onClose}>
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

WatchlistModal.propTypes = {
  show: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onWatchlistUpdated: PropTypes.func,
};
