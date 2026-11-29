/**
 * @file Filterable Price & Technical Indicator Alerts Watchlist Table Component
 * @description Displays active and triggered alerts with multi-criteria filtering (User, Status, Search),
 * CSV & JSON export links, audit history trigger, edit pre-population, 1-click re-arm toggle, and delete.
 * @module components/alerts/AlertsTable
 */

import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import PropTypes from 'prop-types';
import Swal from 'sweetalert2';
import {
  filteredAlertsAtom,
  filtersAtom,
  usersListAtom,
  editingAlertAtom,
  alertsAtom,
} from '../../atoms/cryptoAlertsAtoms.js';
import { deleteAlert, toggleAlertTrigger } from '../../api/cryptoAlertsApi.js';

function renderConditionBadge(alert) {
  const cond = alert.condition_type || 'ABOVE';
  const target = Number(alert.target_price) || 0;

  if (cond === 'ABOVE') {
    return (
      <span className="badge bg-success-subtle text-success border border-success-subtle">
        &gt;= ABOVE
      </span>
    );
  }
  if (cond === 'BELOW') {
    return (
      <span className="badge bg-danger-subtle text-danger border border-danger-subtle">
        &lt;= BELOW
      </span>
    );
  }
  if (cond === 'PCT_CHANGE_24H_ABOVE') {
    return (
      <span className="badge bg-success-subtle text-success border border-success-subtle">
        🚀 24h Surge
      </span>
    );
  }
  if (cond === 'PCT_CHANGE_24H_BELOW') {
    return (
      <span className="badge bg-danger-subtle text-danger border border-danger-subtle">
        🩸 24h Drop
      </span>
    );
  }
  if (cond === 'TRAILING_STOP') {
    return (
      <span className="badge bg-warning-subtle text-warning border border-warning-subtle">
        🛡️ Trailing Stop
      </span>
    );
  }
  if (cond === 'RSI_ABOVE') {
    return (
      <span className="badge bg-danger-subtle text-danger border border-danger-subtle">
        ⚡ RSI &gt;= {target.toFixed(0)}
      </span>
    );
  }
  if (cond === 'RSI_BELOW') {
    return (
      <span className="badge bg-success-subtle text-success border border-success-subtle">
        ⚡ RSI &lt;= {target.toFixed(0)}
      </span>
    );
  }
  if (cond === 'SMA_GOLDEN_CROSS') {
    return (
      <span className="badge bg-success-subtle text-success border border-success-subtle">
        ✨ SMA Golden Cross
      </span>
    );
  }
  if (cond === 'SMA_DEATH_CROSS') {
    return (
      <span className="badge bg-danger-subtle text-danger border border-danger-subtle">
        💀 SMA Death Cross
      </span>
    );
  }
  if (cond === 'VOLUME_SPIKE') {
    return (
      <span className="badge bg-info-subtle text-info border border-info-subtle">
        📊 Vol Spike &gt;= {target.toFixed(1)}x
      </span>
    );
  }
  return <span className="badge bg-secondary-subtle text-secondary border">{cond}</span>;
}

function renderTargetDisplay(alert) {
  const cond = alert.condition_type || 'ABOVE';
  const target = Number(alert.target_price) || 0;

  if (cond.startsWith('PCT_CHANGE_24H') || cond === 'TRAILING_STOP') {
    const sign = cond === 'PCT_CHANGE_24H_BELOW' || cond === 'TRAILING_STOP' ? '-' : '+';
    return (
      <div>
        <span>
          {sign}
          {target.toFixed(2)}%
        </span>
        {cond === 'TRAILING_STOP' && alert.peak_price && (
          <small className="text-secondary d-block" style={{ fontSize: '0.68rem' }}>
            Peak: ${Number(alert.peak_price).toLocaleString('en-US')}
          </small>
        )}
      </div>
    );
  }
  if (cond.startsWith('RSI_')) {
    return <span>RSI {target.toFixed(0)}</span>;
  }
  if (cond === 'VOLUME_SPIKE') {
    return <span>{target.toFixed(1)}× Avg</span>;
  }
  if (cond.startsWith('SMA_')) {
    return <span>SMA 50/200 Cross</span>;
  }
  return (
    <span>
      $
      {target.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}
    </span>
  );
}

export default function AlertsTable({ onViewAuditHistory, onAlertsChanged }) {
  const filteredAlerts = useAtomValue(filteredAlertsAtom);
  const users = useAtomValue(usersListAtom);
  const [filters, setFilters] = useAtom(filtersAtom);
  const setEditingAlert = useSetAtom(editingAlertAtom);
  const setAlerts = useSetAtom(alertsAtom);

  const handleToggleAlert = async (alert) => {
    try {
      const nextState = !alert.is_triggered;
      await toggleAlertTrigger(alert.id, nextState);
      setAlerts((prev) =>
        prev.map((item) =>
          item.id === alert.id ? { ...item, is_triggered: nextState } : item
        )
      );
      if (typeof onAlertsChanged === 'function') {
        await onAlertsChanged();
      }
    } catch (err) {
      if (typeof Swal?.fire === 'function') {
        Swal.fire({
          icon: 'error',
          title: 'Failed to Update Alert',
          text: err?.response?.data?.error || err.message,
        });
      }
    }
  };

  const handleDeleteAlert = async (alert) => {
    try {
      await deleteAlert(alert.id);
      setAlerts((prev) => prev.filter((item) => item.id !== alert.id));
      if (typeof onAlertsChanged === 'function') {
        await onAlertsChanged();
      }
    } catch (err) {
      if (typeof Swal?.fire === 'function') {
        Swal.fire({
          icon: 'error',
          title: 'Failed to Delete Alert',
          text: err?.response?.data?.error || err.message,
        });
      }
    }
  };

  const statusParam =
    filters.status && filters.status !== 'all' ? `?status=${filters.status}` : '';

  return (
    <div className="card shadow-sm mb-4">
      {/* Filter Toolbar Header */}
      <div className="card-header bg-body-tertiary py-3 border-bottom">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div>
            <h5 className="card-title fw-bold m-0 text-body">📋 Price Alerts Watchlist</h5>
            <small className="text-secondary">
              {filteredAlerts.length} alerts matching current criteria
            </small>
          </div>

          {/* Multi-Criteria Filter Controls */}
          <div className="d-flex align-items-center gap-2 flex-wrap">
            {/* Create New Alert Popup Button */}
            <button
              type="button"
              className="btn btn-primary btn-sm fw-semibold d-flex align-items-center gap-1 shadow-sm"
              onClick={() => setEditingAlert({ isNew: true })}
              title="Open Create Price Alert Popup"
            >
              <span>➕</span>
              <span>New Alert</span>
            </button>

            {/* Search Input */}
            <input
              type="search"
              className="form-control form-control-sm"
              style={{ width: '165px' }}
              placeholder="Search pair or type..."
              aria-label="Search alerts"
              value={filters.search || ''}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, search: e.target.value }))
              }
            />

            {/* User Filter */}
            {users.length > 1 && (
              <select
                className="form-select form-select-sm"
                style={{ width: 'auto' }}
                aria-label="Filter by User"
                value={filters.userId || ''}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, userId: e.target.value }))
                }
              >
                <option value="">Filter by User (All)</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.username}
                  </option>
                ))}
              </select>
            )}

            {/* Status Filter */}
            <select
              className="form-select form-select-sm"
              style={{ width: 'auto' }}
              aria-label="Filter by Status"
              value={filters.status || 'all'}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, status: e.target.value }))
              }
            >
              <option value="all">All Statuses</option>
              <option value="active">🟢 Active</option>
              <option value="triggered">🔴 Triggered</option>
            </select>

            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              onClick={() => setFilters({ userId: '', status: 'all', search: '' })}
            >
              Reset
            </button>

            {/* Direct CSV / JSON Export Links */}
            <a
              href={`/api/alerts.csv${statusParam}`}
              className="btn btn-outline-success btn-sm"
              title="Download Filtered Alerts as CSV"
            >
              📊 CSV
            </a>
            <a
              href={`/api/alerts.json${statusParam}`}
              target="_blank"
              rel="noreferrer"
              className="btn btn-outline-info btn-sm"
              title="Export Filtered Alerts as JSON"
            >
              📦 JSON
            </a>
          </div>
        </div>
      </div>

      {/* Responsive Alerts Table */}
      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0">
          <thead className="table-light">
            <tr>
              <th scope="col" className="ps-3">
                ID
              </th>
              <th scope="col">User</th>
              <th scope="col">Asset</th>
              <th scope="col">Exchange</th>
              <th scope="col">Condition</th>
              <th scope="col">Target</th>
              <th scope="col">Channel</th>
              <th scope="col">Status</th>
              <th scope="col" className="text-end pe-3">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredAlerts.length === 0 ? (
              <tr>
                <td colSpan={9} className="text-center py-4 text-muted">
                  No price alerts found matching the selected filters. Click{' '}
                  <strong>➕ New Alert</strong> above to create one!
                </td>
              </tr>
            ) : (
              filteredAlerts.map((alert) => (
                <tr
                  key={alert.id}
                  className={alert.is_triggered ? 'table-danger-subtle' : ''}
                >
                  <td className="ps-3 fw-bold text-secondary">#{alert.id}</td>
                  <td>
                    <span className="fw-semibold">{alert.username}</span>
                  </td>
                  <td>
                    <span className="badge bg-secondary-subtle text-secondary border">
                      {alert.asset_symbol}
                    </span>
                  </td>
                  <td>
                    <small className="text-muted">{alert.exchange_name}</small>
                  </td>
                  <td>{renderConditionBadge(alert)}</td>
                  <td className="fw-bold text-body">{renderTargetDisplay(alert)}</td>
                  <td>
                    {alert.notification_channel === 'TELEGRAM' && (
                      <span
                        className="badge bg-info-subtle text-info border border-info-subtle"
                        title={alert.recipient_target || ''}
                      >
                        ✈️ TG
                      </span>
                    )}
                    {alert.notification_channel === 'DISCORD' && (
                      <span
                        className="badge bg-primary-subtle text-primary border border-primary-subtle"
                        title={alert.recipient_target || ''}
                      >
                        💬 Discord
                      </span>
                    )}
                    {alert.notification_channel === 'EMAIL' && (
                      <span
                        className="badge bg-warning-subtle text-warning border border-warning-subtle"
                        title={alert.recipient_target || ''}
                      >
                        ✉️ Email
                      </span>
                    )}
                    {(!alert.notification_channel ||
                      alert.notification_channel === 'IN_APP') && (
                      <span className="badge bg-secondary-subtle text-secondary border">
                        📱 App
                      </span>
                    )}
                  </td>
                  <td>
                    {alert.is_triggered ? (
                      <div>
                        <span className="badge badge-triggered px-2 py-1">
                          🔴 TRIGGERED
                        </span>
                        {alert.triggered_at && (
                          <div className="text-muted" style={{ fontSize: '10px' }}>
                            {new Date(alert.triggered_at).toLocaleTimeString()}
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="badge badge-active px-2 py-1">🟢 ACTIVE</span>
                    )}
                  </td>
                  <td className="text-end pe-3">
                    <div className="d-inline-flex gap-1">
                      {/* Audit History Button */}
                      <button
                        type="button"
                        className="btn btn-outline-info btn-sm py-0 px-2"
                        onClick={() => {
                          if (typeof onViewAuditHistory === 'function') {
                            onViewAuditHistory(alert);
                          }
                        }}
                        title={`View Audit Trail for Alert #${alert.id}`}
                      >
                        📜
                      </button>

                      {/* Re-Arm / Toggle Button */}
                      {alert.is_triggered && (
                        <button
                          type="button"
                          className="btn btn-outline-success btn-sm py-0 px-2"
                          onClick={() => handleToggleAlert(alert)}
                          title="Re-Arm Alert"
                        >
                          Re-Arm
                        </button>
                      )}

                      {/* Edit Button */}
                      <button
                        type="button"
                        className="btn btn-outline-primary btn-sm py-0 px-2"
                        onClick={() => setEditingAlert(alert)}
                        title={`Edit Alert #${alert.id}`}
                      >
                        Edit
                      </button>

                      {/* Delete Button */}
                      <button
                        type="button"
                        className="btn btn-outline-danger btn-sm py-0 px-2"
                        onClick={() => handleDeleteAlert(alert)}
                        title={`Delete Alert #${alert.id}`}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

AlertsTable.propTypes = {
  onViewAuditHistory: PropTypes.func,
  onAlertsChanged: PropTypes.func,
};
