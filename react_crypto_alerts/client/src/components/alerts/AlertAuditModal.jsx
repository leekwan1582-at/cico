/**
 * @file Alert Audit Trail Timeline Modal Component
 * @description Fetches and displays the chronological lifecycle history (`CREATED`, `TRIGGERED`, `RE-ARMED`,
 * `NOTIFIED`, `FAILED`) for a specific alert via `GET /api/alerts/:id/events`.
 * @module components/alerts/AlertAuditModal
 */

import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { fetchAlertEvents } from '../../api/cryptoAlertsApi.js';

function resolveEventBadge(eventType = '') {
  const upper = String(eventType).toUpperCase();
  if (upper === 'TRIGGERED') return 'bg-danger-subtle text-danger border-danger-subtle';
  if (upper === 'RE-ARMED') return 'bg-warning-subtle text-warning border-warning-subtle';
  if (upper === 'NOTIFIED') return 'bg-info-subtle text-info border-info-subtle';
  if (upper === 'FAILED') return 'bg-danger text-white';
  return 'bg-success-subtle text-success border-success-subtle';
}

export default function AlertAuditModal({ show, alert, onClose }) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [events, setEvents] = useState([]);

  useEffect(() => {
    let isCancelled = false;

    async function loadEvents() {
      if (!show || !alert?.id) return;
      setLoading(true);
      setErrorMsg(null);
      try {
        const data = await fetchAlertEvents(alert.id);
        if (!isCancelled) {
          setEvents(Array.isArray(data.events) ? data.events : []);
        }
      } catch (err) {
        if (!isCancelled) {
          setErrorMsg(err?.response?.data?.error || err.message || 'Failed to load audit events');
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    }

    loadEvents();
    return () => {
      isCancelled = true;
    };
  }, [show, alert]);

  if (!show || !alert) return null;

  return (
    <div
      className="modal fade show d-block"
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="alertAuditModalTitle"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.65)' }}
    >
      <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable">
        <div className="modal-content shadow-lg">
          <div className="modal-header bg-body-tertiary">
            <h5 className="modal-title fw-bold" id="alertAuditModalTitle">
              📜 Audit Trail — Alert #{alert.id} ({alert.asset_symbol})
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
              <div className="text-center py-4 text-secondary small">
                <div className="spinner-border spinner-border-sm text-primary me-2" role="status" />
                <span>Loading audit events...</span>
              </div>
            )}

            {errorMsg && !loading && (
              <div className="alert alert-danger py-2 small">{errorMsg}</div>
            )}

            {!loading && !errorMsg && events.length === 0 && (
              <div className="text-center py-4 text-secondary small">
                No audit events recorded for this alert yet.
              </div>
            )}

            {!loading && events.length > 0 && (
              <ul className="list-group list-group-flush small">
                {events.map((ev) => (
                  <li key={ev.id} className="list-group-item px-0 py-2">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <span className={`badge border ${resolveEventBadge(ev.event_type)}`}>
                        {ev.event_type}
                      </span>
                      <small className="text-secondary">
                        {ev.created_at ? new Date(ev.created_at).toLocaleString() : ''}
                      </small>
                    </div>
                    <div className="text-body">{ev.message}</div>
                    {ev.price_at_event !== null && ev.price_at_event !== undefined && (
                      <small className="text-secondary d-block mt-1">
                        Market Price at Event: $
                        {Number(ev.price_at_event).toLocaleString('en-US')}
                      </small>
                    )}
                  </li>
                ))}
              </ul>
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

AlertAuditModal.propTypes = {
  show: PropTypes.bool.isRequired,
  alert: PropTypes.shape({
    id: PropTypes.number,
    asset_symbol: PropTypes.string,
  }),
  onClose: PropTypes.func.isRequired,
};
