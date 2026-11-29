/**
 * @file Personal Access Tokens (PAT `cpat_...`) Manager Modal Component
 * @description Lists active SHA-256 hashed Personal Access Tokens (`GET /api/tokens`),
 * generates new scoped tokens (`POST /api/tokens`) displaying the raw secret once,
 * and revokes tokens (`DELETE /api/tokens/:id`).
 * @module components/settings/ApiTokensModal
 */

import { useState, useEffect, useCallback } from 'react';
import PropTypes from 'prop-types';
import {
  fetchApiTokens,
  createApiToken,
  revokeApiToken,
} from '../../api/cryptoAlertsApi.js';

export default function ApiTokensModal({ show, onClose }) {
  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [newTokenSecret, setNewTokenSecret] = useState(null);

  const [tokenName, setTokenName] = useState('');
  const [scopeRead, setScopeRead] = useState(true);
  const [scopeWrite, setScopeWrite] = useState(false);
  const [expiresInDays, setExpiresInDays] = useState(30);

  const loadTokens = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchApiTokens();
      setTokens(Array.isArray(data.tokens) ? data.tokens : []);
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || 'Failed to load API tokens');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (show) {
      setNewTokenSecret(null);
      loadTokens();
    }
  }, [show, loadTokens]);

  if (!show) return null;

  const handleCreateToken = async (e) => {
    e.preventDefault();
    if (!tokenName.trim()) return;
    setCreating(true);
    setErrorMsg(null);
    setNewTokenSecret(null);
    try {
      const scopes = [];
      if (scopeRead) scopes.push('read:alerts');
      if (scopeWrite) scopes.push('write:alerts');
      if (scopes.length === 0) scopes.push('read:alerts');

      const res = await createApiToken({
        name: tokenName.trim(),
        scopes,
        expiresInDays: Number(expiresInDays) || 30,
      });

      setNewTokenSecret(res.token?.rawToken || res.token?.token || null);
      setTokenName('');
      await loadTokens();
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || 'Failed to generate token');
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (tokenId) => {
    setErrorMsg(null);
    try {
      await revokeApiToken(tokenId);
      setTokens((prev) => prev.filter((t) => t.id !== tokenId));
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || 'Failed to revoke token');
    }
  };

  return (
    <div
      className="modal fade show d-block"
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="apiTokensModalTitle"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.65)' }}
    >
      <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
        <div className="modal-content shadow-lg">
          <div className="modal-header bg-body-tertiary">
            <h5 className="modal-title fw-bold" id="apiTokensModalTitle">
              🔑 Personal Access Tokens (REST API &amp; CLI Automation)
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

            {newTokenSecret && (
              <div className="alert alert-success">
                <strong className="d-block mb-1">
                  🎉 New Personal Access Token Generated — Copy Now!
                </strong>
                <p className="small mb-2">
                  For security, only the SHA-256 hash is stored in the database. This secret will
                  not be shown again:
                </p>
                <div className="p-2 bg-dark text-warning rounded font-monospace small user-select-all">
                  {newTokenSecret}
                </div>
              </div>
            )}

            {/* Create Token Form */}
            <form
              className="p-3 mb-3 border rounded bg-body-tertiary"
              onSubmit={handleCreateToken}
            >
              <h6 className="fw-bold mb-2">Generate New Scoped Token</h6>
              <div className="row g-2 align-items-end">
                <div className="col-md-5">
                  <label htmlFor="patNameInput" className="form-label small fw-semibold mb-1">
                    Token Label
                  </label>
                  <input
                    id="patNameInput"
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="e.g. TradingView Webhook / Python Bot"
                    value={tokenName}
                    onChange={(e) => setTokenName(e.target.value)}
                    required
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold mb-1 d-block">
                    Token Scopes
                  </label>
                  <div className="d-flex gap-3">
                    <div className="form-check">
                      <input
                        id="scopeReadCheck"
                        type="checkbox"
                        className="form-check-input"
                        checked={scopeRead}
                        onChange={(e) => setScopeRead(e.target.checked)}
                      />
                      <label htmlFor="scopeReadCheck" className="form-check-label small">
                        read:alerts
                      </label>
                    </div>
                    <div className="form-check">
                      <input
                        id="scopeWriteCheck"
                        type="checkbox"
                        className="form-check-input"
                        checked={scopeWrite}
                        onChange={(e) => setScopeWrite(e.target.checked)}
                      />
                      <label htmlFor="scopeWriteCheck" className="form-check-label small">
                        write:alerts
                      </label>
                    </div>
                  </div>
                </div>
                <div className="col-md-3">
                  <label htmlFor="patExpirySelect" className="form-label small fw-semibold mb-1">
                    Expiration
                  </label>
                  <select
                    id="patExpirySelect"
                    className="form-select form-select-sm"
                    value={expiresInDays}
                    onChange={(e) => setExpiresInDays(Number(e.target.value))}
                  >
                    <option value={7}>7 Days</option>
                    <option value={30}>30 Days</option>
                    <option value={90}>90 Days</option>
                    <option value={365}>1 Year</option>
                  </select>
                </div>
              </div>
              <div className="mt-3 text-end">
                <button
                  type="submit"
                  className="btn btn-sm btn-primary fw-semibold"
                  disabled={creating}
                >
                  {creating ? 'Generating...' : '➕ Generate Token'}
                </button>
              </div>
            </form>

            {/* Active Tokens Table */}
            <h6 className="fw-bold mb-2">Active Tokens ({tokens.length})</h6>
            {loading ? (
              <div className="text-center py-3 text-secondary small">Loading tokens...</div>
            ) : (
              <div className="table-responsive">
                <table className="table table-sm align-middle small">
                  <thead className="table-light">
                    <tr>
                      <th>Name</th>
                      <th>Prefix</th>
                      <th>Scopes</th>
                      <th>Expires</th>
                      <th className="text-end">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tokens.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="text-center py-3 text-secondary">
                          No active Personal Access Tokens.
                        </td>
                      </tr>
                    ) : (
                      tokens.map((t) => (
                        <tr key={t.id}>
                          <td className="fw-semibold">{t.name}</td>
                          <td>
                            <code>{t.token_prefix}...</code>
                          </td>
                          <td>
                            <span className="badge bg-info-subtle text-info border">
                              {t.scopes}
                            </span>
                          </td>
                          <td>
                            {t.expires_at
                              ? new Date(t.expires_at).toLocaleDateString()
                              : 'Never'}
                          </td>
                          <td className="text-end">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger py-0 px-2"
                              onClick={() => handleRevoke(t.id)}
                            >
                              Revoke
                            </button>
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

ApiTokensModal.propTypes = {
  show: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
};
