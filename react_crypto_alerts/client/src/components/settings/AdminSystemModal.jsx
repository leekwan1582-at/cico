/**
 * @file RBAC Administrator System Diagnostics, Exchange Manager & Master Asset Registry Modal
 * @description Restricted to `ADMIN` role users. Provides host/DB health telemetry (`/api/admin/health/detail`),
 * exchange registration & priority management (`/api/admin/exchanges`), master asset registry (`/api/admin/assets`),
 * and database reset/re-seeding (`/api/admin/reset`).
 * @module components/settings/AdminSystemModal
 */

import { useState, useEffect, useCallback } from 'react';
import PropTypes from 'prop-types';
import Swal from 'sweetalert2';
import {
  fetchAdminHealthDetail,
  fetchAdminExchanges,
  createAdminExchange,
  updateAdminExchange,
  fetchAdminMasterAssets,
  deleteAdminMasterAsset,
  resetDatabaseAndReseed,
} from '../../api/cryptoAlertsApi.js';

export default function AdminSystemModal({
  show,
  initialTab = 'health',
  onClose,
  onSystemChanged,
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const [healthDetail, setHealthDetail] = useState(null);
  const [exchanges, setExchanges] = useState([]);
  const [masterAssets, setMasterAssets] = useState([]);

  const [newCcxtId, setNewCcxtId] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newPriority, setNewPriority] = useState(10);

  const loadAdminData = useCallback(async () => {
    if (!show) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [hData, exData, assetData] = await Promise.all([
        fetchAdminHealthDetail(),
        fetchAdminExchanges(),
        fetchAdminMasterAssets(),
      ]);
      setHealthDetail(hData);
      setExchanges(Array.isArray(exData.exchanges) ? exData.exchanges : []);
      setMasterAssets(Array.isArray(assetData.assets) ? assetData.assets : []);
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || 'Failed to load admin diagnostics');
    } finally {
      setLoading(false);
    }
  }, [show]);

  useEffect(() => {
    if (show) {
      setActiveTab(initialTab || 'health');
      loadAdminData();
    }
  }, [show, initialTab, loadAdminData]);

  if (!show) return null;

  const handleAddExchange = async (e) => {
    e.preventDefault();
    if (!newCcxtId.trim() || !newDisplayName.trim()) return;
    setErrorMsg(null);
    try {
      await createAdminExchange({
        ccxt_id: newCcxtId.trim().toLowerCase(),
        display_name: newDisplayName.trim(),
        priority_order: Number(newPriority) || 10,
        is_active: true,
      });
      setNewCcxtId('');
      setNewDisplayName('');
      await loadAdminData();
      if (typeof onSystemChanged === 'function') {
        await onSystemChanged();
      }
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || 'Failed to register exchange');
    }
  };

  const handleToggleExchangeActive = async (ex) => {
    setErrorMsg(null);
    try {
      await updateAdminExchange(ex.id, {
        is_active: !ex.is_active,
      });
      await loadAdminData();
      if (typeof onSystemChanged === 'function') {
        await onSystemChanged();
      }
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || 'Failed to update exchange');
    }
  };

  const handleDeleteMasterAsset = async (asset) => {
    setErrorMsg(null);
    try {
      await deleteAdminMasterAsset(asset.id);
      await loadAdminData();
      if (typeof onSystemChanged === 'function') {
        await onSystemChanged();
      }
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || 'Failed to delete master asset');
    }
  };

  const handleResetDatabase = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      await resetDatabaseAndReseed();
      await loadAdminData();
      if (typeof onSystemChanged === 'function') {
        await onSystemChanged();
      }
      if (typeof Swal?.fire === 'function') {
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: 'Database reset & baseline data re-seeded',
          showConfirmButton: false,
          timer: 3000,
        });
      }
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || 'Database reset failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="modal fade show d-block"
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="adminSystemModalTitle"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.65)' }}
    >
      <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <div className="modal-content shadow-lg">
          <div className="modal-header bg-body-tertiary">
            <h5 className="modal-title fw-bold text-danger" id="adminSystemModalTitle">
              🛡️ Administrator System Control &amp; Diagnostics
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
              <div className="alert alert-danger py-2 small">{errorMsg}</div>
            )}

            <ul className="nav nav-tabs mb-3">
              <li className="nav-item">
                <button
                  type="button"
                  className={`nav-link ${activeTab === 'health' ? 'active fw-semibold' : ''}`}
                  onClick={() => setActiveTab('health')}
                >
                  🩺 System Health &amp; DB
                </button>
              </li>
              <li className="nav-item">
                <button
                  type="button"
                  className={`nav-link ${activeTab === 'exchanges' ? 'active fw-semibold' : ''}`}
                  onClick={() => setActiveTab('exchanges')}
                >
                  🏦 Exchanges ({exchanges.length})
                </button>
              </li>
              <li className="nav-item">
                <button
                  type="button"
                  className={`nav-link ${activeTab === 'assets' ? 'active fw-semibold' : ''}`}
                  onClick={() => setActiveTab('assets')}
                >
                  🪙 Master Assets ({masterAssets.length})
                </button>
              </li>
            </ul>

            {loading ? (
              <div className="text-center py-4 text-secondary small">
                Loading administrator diagnostics...
              </div>
            ) : activeTab === 'health' && healthDetail ? (
              <div className="small">
                <div className="row g-2 mb-3">
                  <div className="col-sm-4">
                    <div className="p-2 border rounded bg-body-tertiary">
                      <span className="text-secondary d-block">Node.js Runtime</span>
                      <strong>{healthDetail.host?.nodeVersion}</strong> ({healthDetail.host?.platform})
                    </div>
                  </div>
                  <div className="col-sm-4">
                    <div className="p-2 border rounded bg-body-tertiary">
                      <span className="text-secondary d-block">Memory (RSS / Heap)</span>
                      <strong>
                        {healthDetail.memory?.rssMb} MB / {healthDetail.memory?.heapUsedMb} MB
                      </strong>
                    </div>
                  </div>
                  <div className="col-sm-4">
                    <div className="p-2 border rounded bg-body-tertiary">
                      <span className="text-secondary d-block">MariaDB Server</span>
                      <strong>{healthDetail.database?.serverVersion}</strong>
                    </div>
                  </div>
                </div>

                {/* Table Row Counts */}
                <h6 className="fw-bold mb-2">Database Table Row Counts</h6>
                <div className="row g-2 mb-3 text-center">
                  {Object.entries(healthDetail.database?.tableRowCounts || {}).map(
                    ([k, count]) => (
                      <div key={k} className="col-4 col-md-2">
                        <div className="p-2 border rounded bg-body-tertiary">
                          <small className="text-secondary d-block">
                            {k.replace('_count', '')}
                          </small>
                          <strong>{count}</strong>
                        </div>
                      </div>
                    )
                  )}
                </div>

                <div className="p-3 border border-danger-subtle rounded bg-danger-subtle text-danger d-flex justify-content-between align-items-center">
                  <div>
                    <strong className="d-block">⚠️ Reset &amp; Re-Seed Database</strong>
                    <span>
                      Restores baseline users, 250 daily candles, and 208 Monday-aligned weekly
                      candles.
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger fw-semibold"
                    onClick={handleResetDatabase}
                  >
                    Re-Seed DB
                  </button>
                </div>
              </div>
            ) : activeTab === 'exchanges' ? (
              <div>
                <form
                  className="row g-2 mb-3 p-2 border rounded bg-body-tertiary align-items-end"
                  onSubmit={handleAddExchange}
                >
                  <div className="col-sm-4">
                    <label htmlFor="ccxtIdInput" className="form-label small fw-semibold mb-1">
                      CCXT Exchange ID
                    </label>
                    <input
                      id="ccxtIdInput"
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="e.g. kraken"
                      value={newCcxtId}
                      onChange={(e) => setNewCcxtId(e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-sm-4">
                    <label htmlFor="exNameInput" className="form-label small fw-semibold mb-1">
                      Display Name
                    </label>
                    <input
                      id="exNameInput"
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="e.g. Kraken Pro"
                      value={newDisplayName}
                      onChange={(e) => setNewDisplayName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-sm-2">
                    <label htmlFor="exPriorityInput" className="form-label small fw-semibold mb-1">
                      Priority
                    </label>
                    <input
                      id="exPriorityInput"
                      type="number"
                      className="form-control form-control-sm"
                      value={newPriority}
                      onChange={(e) => setNewPriority(e.target.value)}
                    />
                  </div>
                  <div className="col-sm-2">
                    <button type="submit" className="btn btn-primary btn-sm w-100">
                      ➕ Add
                    </button>
                  </div>
                </form>

                <table className="table table-sm align-middle small">
                  <thead className="table-light">
                    <tr>
                      <th>Priority</th>
                      <th>CCXT ID</th>
                      <th>Display Name</th>
                      <th>Status</th>
                      <th className="text-end">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {exchanges.map((ex) => (
                      <tr key={ex.id}>
                        <td>#{ex.priority_order}</td>
                        <td>
                          <code>{ex.ccxt_id}</code>
                        </td>
                        <td className="fw-semibold">{ex.display_name}</td>
                        <td>
                          <span
                            className={`badge ${
                              ex.is_active ? 'bg-success' : 'bg-secondary'
                            }`}
                          >
                            {ex.is_active ? 'Active' : 'Disabled'}
                          </span>
                        </td>
                        <td className="text-end">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary py-0 px-2"
                            onClick={() => handleToggleExchangeActive(ex)}
                          >
                            {ex.is_active ? 'Disable' : 'Enable'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-sm align-middle small">
                  <thead className="table-light">
                    <tr>
                      <th>ID</th>
                      <th>Symbol</th>
                      <th>Name</th>
                      <th>Last D1 Close</th>
                      <th>Watchers</th>
                      <th>Alerts</th>
                      <th className="text-end">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {masterAssets.map((a) => (
                      <tr key={a.id}>
                        <td>#{a.id}</td>
                        <td className="fw-bold">{a.symbol}</td>
                        <td>{a.name}</td>
                        <td>${Number(a.last_d1_close).toLocaleString('en-US')}</td>
                        <td>{a.total_watchers}</td>
                        <td>{a.total_alerts}</td>
                        <td className="text-end">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger py-0 px-2"
                            onClick={() => handleDeleteMasterAsset(a)}
                          >
                            Delete Master
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-sm btn-secondary" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

AdminSystemModal.propTypes = {
  show: PropTypes.bool.isRequired,
  initialTab: PropTypes.string,
  onClose: PropTypes.func.isRequired,
  onSystemChanged: PropTypes.func,
};
