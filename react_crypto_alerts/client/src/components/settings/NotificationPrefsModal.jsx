/**
 * @file Multi-Channel Notification Preferences & Delivery Logs Modal Component
 * @description Manages AES-256-GCM encrypted Telegram, Discord, and Email targets, Quiet Hours schedule,
 * on-demand test notification dispatch (`POST /api/notifications/test`), and delivery audit history (`GET /api/notifications/logs`).
 * @module components/settings/NotificationPrefsModal
 */

import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import Swal from 'sweetalert2';
import {
  fetchNotificationPreferences,
  saveNotificationPreferences,
  sendTestNotification,
  fetchNotificationLogs,
} from '../../api/cryptoAlertsApi.js';

export default function NotificationPrefsModal({ show, onClose }) {
  const [activeTab, setActiveTab] = useState('prefs');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testingChannel, setTestingChannel] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [logs, setLogs] = useState([]);

  const [formState, setFormState] = useState({
    default_channel: 'IN_APP',
    telegram_target: '',
    discord_target: '',
    email_target: '',
    quiet_hours_enabled: false,
    quiet_hours_start: '22:00',
    quiet_hours_end: '07:00',
    timezone: 'Asia/Singapore',
  });

  useEffect(() => {
    let isCancelled = false;

    async function loadPreferencesAndLogs() {
      if (!show) return;
      setLoading(true);
      setErrorMsg(null);
      try {
        const [prefData, logData] = await Promise.all([
          fetchNotificationPreferences(),
          fetchNotificationLogs(),
        ]);
        if (isCancelled) return;
        const p = prefData.preferences || {};
        setFormState({
          default_channel: p.defaultChannel || 'IN_APP',
          telegram_target: p.telegramTarget || '',
          discord_target: p.discordTarget || '',
          email_target: p.emailTarget || '',
          quiet_hours_enabled: Boolean(p.quietHoursEnabled),
          quiet_hours_start: p.quietHoursStart || '22:00',
          quiet_hours_end: p.quietHoursEnd || '07:00',
          timezone: p.timezone || 'Asia/Singapore',
        });
        setLogs(Array.isArray(logData.logs) ? logData.logs : []);
      } catch (err) {
        if (!isCancelled) {
          setErrorMsg(
            err?.response?.data?.error || err.message || 'Failed to load notification settings'
          );
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    }

    loadPreferencesAndLogs();
    return () => {
      isCancelled = true;
    };
  }, [show]);

  if (!show) return null;

  const handleSavePreferences = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      await saveNotificationPreferences(formState);
      if (typeof Swal?.fire === 'function') {
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: 'Notification preferences encrypted & saved',
          showConfirmButton: false,
          timer: 2500,
        });
      }
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || 'Failed to save preferences');
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async (channel) => {
    setTestingChannel(channel);
    setErrorMsg(null);
    try {
      let target = '';
      if (channel === 'TELEGRAM') target = formState.telegram_target;
      else if (channel === 'DISCORD') target = formState.discord_target;
      else if (channel === 'EMAIL') target = formState.email_target;

      const res = await sendTestNotification({ channel, target });
      const logData = await fetchNotificationLogs();
      setLogs(Array.isArray(logData.logs) ? logData.logs : []);

      if (typeof Swal?.fire === 'function') {
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'info',
          title: res.message || `Test notification sent via ${channel}`,
          showConfirmButton: false,
          timer: 3000,
        });
      }
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || 'Test dispatch failed');
    } finally {
      setTestingChannel(null);
    }
  };

  return (
    <div
      className="modal fade show d-block"
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="notifPrefsModalTitle"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.65)' }}
    >
      <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <div className="modal-content shadow-lg">
          <div className="modal-header bg-body-tertiary">
            <h5 className="modal-title fw-bold" id="notifPrefsModalTitle">
              🔔 Multi-Channel Notification Preferences &amp; Quiet Hours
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
                  className={`nav-link ${activeTab === 'prefs' ? 'active fw-semibold' : ''}`}
                  onClick={() => setActiveTab('prefs')}
                >
                  ⚙️ Channel Targets &amp; Quiet Hours
                </button>
              </li>
              <li className="nav-item">
                <button
                  type="button"
                  className={`nav-link ${activeTab === 'logs' ? 'active fw-semibold' : ''}`}
                  onClick={() => setActiveTab('logs')}
                >
                  📋 Delivery Audit Log ({logs.length})
                </button>
              </li>
            </ul>

            {loading ? (
              <div className="text-center py-4 text-secondary small">
                Loading notification preferences...
              </div>
            ) : activeTab === 'prefs' ? (
              <form onSubmit={handleSavePreferences}>
                <div className="row g-3">
                  <div className="col-md-6">
                    <label htmlFor="defaultChannelSelect" className="form-label small fw-semibold">
                      Default Dispatch Channel
                    </label>
                    <select
                      id="defaultChannelSelect"
                      className="form-select form-select-sm"
                      value={formState.default_channel}
                      onChange={(e) =>
                        setFormState((p) => ({ ...p, default_channel: e.target.value }))
                      }
                    >
                      <option value="IN_APP">📱 In-App Dashboard</option>
                      <option value="TELEGRAM">✈️ Telegram Bot</option>
                      <option value="DISCORD">💬 Discord Webhook</option>
                      <option value="EMAIL">✉️ Email</option>
                    </select>
                  </div>

                  <div className="col-md-6">
                    <label htmlFor="emailTargetInput" className="form-label small fw-semibold">
                      Email Destination
                    </label>
                    <div className="input-group input-group-sm">
                      <input
                        id="emailTargetInput"
                        type="email"
                        className="form-control"
                        placeholder="trader@example.com"
                        value={formState.email_target}
                        onChange={(e) =>
                          setFormState((p) => ({ ...p, email_target: e.target.value }))
                        }
                      />
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        disabled={testingChannel !== null}
                        onClick={() => handleSendTest('EMAIL')}
                      >
                        Test
                      </button>
                    </div>
                  </div>

                  <div className="col-md-6">
                    <label htmlFor="telegramTargetInput" className="form-label small fw-semibold">
                      Telegram Chat ID / Handle (AES-256-GCM Encrypted)
                    </label>
                    <div className="input-group input-group-sm">
                      <input
                        id="telegramTargetInput"
                        type="text"
                        className="form-control"
                        placeholder="e.g. @my_trading_chat or 123456789"
                        value={formState.telegram_target}
                        onChange={(e) =>
                          setFormState((p) => ({ ...p, telegram_target: e.target.value }))
                        }
                      />
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        disabled={testingChannel !== null}
                        onClick={() => handleSendTest('TELEGRAM')}
                      >
                        Test
                      </button>
                    </div>
                  </div>

                  <div className="col-md-6">
                    <label htmlFor="discordTargetInput" className="form-label small fw-semibold">
                      Discord Webhook URL (AES-256-GCM Encrypted)
                    </label>
                    <div className="input-group input-group-sm">
                      <input
                        id="discordTargetInput"
                        type="text"
                        className="form-control"
                        placeholder="https://discord.com/api/webhooks/..."
                        value={formState.discord_target}
                        onChange={(e) =>
                          setFormState((p) => ({ ...p, discord_target: e.target.value }))
                        }
                      />
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        disabled={testingChannel !== null}
                        onClick={() => handleSendTest('DISCORD')}
                      >
                        Test
                      </button>
                    </div>
                  </div>

                  {/* Quiet Hours Section */}
                  <div className="col-12">
                    <div className="p-3 border rounded bg-body-tertiary">
                      <div className="form-check form-switch mb-2">
                        <input
                          id="quietHoursSwitch"
                          type="checkbox"
                          className="form-check-input"
                          checked={formState.quiet_hours_enabled}
                          onChange={(e) =>
                            setFormState((p) => ({
                              ...p,
                              quiet_hours_enabled: e.target.checked,
                            }))
                          }
                        />
                        <label
                          htmlFor="quietHoursSwitch"
                          className="form-check-label fw-semibold small"
                        >
                          🌙 Enable Quiet Hours (Pause external push alerts overnight)
                        </label>
                      </div>
                      <div className="row g-2">
                        <div className="col-sm-4">
                          <label htmlFor="quietStart" className="form-label small text-secondary mb-1">
                            Start Time
                          </label>
                          <input
                            id="quietStart"
                            type="time"
                            className="form-control form-control-sm"
                            value={formState.quiet_hours_start}
                            onChange={(e) =>
                              setFormState((p) => ({
                                ...p,
                                quiet_hours_start: e.target.value,
                              }))
                            }
                          />
                        </div>
                        <div className="col-sm-4">
                          <label htmlFor="quietEnd" className="form-label small text-secondary mb-1">
                            End Time
                          </label>
                          <input
                            id="quietEnd"
                            type="time"
                            className="form-control form-control-sm"
                            value={formState.quiet_hours_end}
                            onChange={(e) =>
                              setFormState((p) => ({
                                ...p,
                                quiet_hours_end: e.target.value,
                              }))
                            }
                          />
                        </div>
                        <div className="col-sm-4">
                          <label htmlFor="quietTz" className="form-label small text-secondary mb-1">
                            Timezone
                          </label>
                          <input
                            id="quietTz"
                            type="text"
                            className="form-control form-control-sm"
                            value={formState.timezone}
                            onChange={(e) =>
                              setFormState((p) => ({ ...p, timezone: e.target.value }))
                            }
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="d-flex justify-content-between align-items-center mt-3 pt-2 border-top">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-info"
                    disabled={testingChannel !== null}
                    onClick={() => handleSendTest('IN_APP')}
                  >
                    ⚡ Send In-App Test Alert
                  </button>
                  <button
                    type="submit"
                    className="btn btn-sm btn-primary fw-semibold"
                    disabled={saving}
                  >
                    {saving ? 'Saving...' : '💾 Save Preferences'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="table-responsive" style={{ maxHeight: '340px' }}>
                <table className="table table-sm align-middle small">
                  <thead className="table-light">
                    <tr>
                      <th>ID</th>
                      <th>Channel</th>
                      <th>Target (Masked)</th>
                      <th>Status</th>
                      <th>Attempts</th>
                      <th>Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-3 text-secondary">
                          No notification delivery logs recorded yet.
                        </td>
                      </tr>
                    ) : (
                      logs.map((log) => (
                        <tr key={log.id}>
                          <td>#{log.id}</td>
                          <td>
                            <span className="badge bg-secondary-subtle text-secondary border">
                              {log.channel}
                            </span>
                          </td>
                          <td>
                            <code>{log.recipient_target || 'Dashboard'}</code>
                          </td>
                          <td>
                            <span
                              className={`badge ${
                                log.status === 'SENT'
                                  ? 'bg-success-subtle text-success'
                                  : 'bg-danger-subtle text-danger'
                              }`}
                            >
                              {log.status}
                            </span>
                          </td>
                          <td>
                            {log.attempt_count}/{log.max_attempts}
                          </td>
                          <td>
                            {log.created_at
                              ? new Date(log.created_at).toLocaleString()
                              : ''}
                          </td>
                        </tr>
                      ))
                    )}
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

NotificationPrefsModal.propTypes = {
  show: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
};
