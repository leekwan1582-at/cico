/**
 * @file Top Navigation Bar Component
 * @description Displays brand header, active exchange source badge, user profile & settings menu,
 * real-time SSE Live Sync status & On/Off toggle, Watchlist & Admin modal triggers, D1 price refresh,
 * and adaptive theme switcher.
 * @module components/common/Navbar
 */

import { useState } from 'react';
import { useAtom, useAtomValue } from 'jotai';
import { Link, useLocation } from 'wouter';
import PropTypes from 'prop-types';
import Swal from 'sweetalert2';
import {
  currentUserAtom,
  exchangesAtom,
  lastSourceAtom,
  liveSyncEnabledAtom,
  sseStatusAtom,
} from '../../atoms/cryptoAlertsAtoms.js';
import {
  logoutUser,
  refreshMarketPrices,
  resetDatabaseAndReseed,
  fetchSystemHealth,
} from '../../api/cryptoAlertsApi.js';
import ThemeToggle from './ThemeToggle.jsx';

export default function Navbar({
  onToggleLiveSync,
  onOpenWatchlist,
  onOpenNotificationPrefs,
  onOpenApiTokens,
  onOpenAdminModal,
  onAfterRefresh,
  onLogoutSuccess,
}) {
  const currentUser = useAtomValue(currentUserAtom);
  const exchanges = useAtomValue(exchangesAtom);
  const lastSource = useAtomValue(lastSourceAtom);
  const [liveSyncEnabled, setLiveSyncEnabled] = useAtom(liveSyncEnabledAtom);
  const sseStatus = useAtomValue(sseStatusAtom);
  const [, setLocation] = useLocation();
  const [refreshing, setRefreshing] = useState(false);

  const handleToggleLiveSyncClick = () => {
    if (typeof onToggleLiveSync === 'function') {
      onToggleLiveSync();
      return;
    }
    setLiveSyncEnabled((prev) => {
      const nextVal = !prev;
      try {
        localStorage.setItem('crypto_alerts_live_sync', String(nextVal));
      } catch {
        // Ignore storage errors
      }
      return nextVal;
    });
  };

  const isAdmin =
    currentUser &&
    (String(currentUser.role || '').toUpperCase() === 'ADMIN' ||
      currentUser.username === 'leekwan');

  const activeSourceLabel =
    lastSource ||
    (exchanges && exchanges.length > 0 ? exchanges[0].display_name : 'OKX Singapore');

  const handleRefreshPrices = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const response = await refreshMarketPrices();
      if (typeof onAfterRefresh === 'function') {
        await onAfterRefresh(response);
      }
      if (typeof Swal?.fire === 'function') {
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: response?.message || 'D1 Market Prices Refreshed',
          showConfirmButton: false,
          timer: 3000,
        });
      }
    } catch (err) {
      if (typeof Swal?.fire === 'function') {
        Swal.fire({
          icon: 'error',
          title: 'Refresh Failed',
          text: err?.response?.data?.error || err.message || 'Unable to refresh market data',
        });
      }
    } finally {
      setRefreshing(false);
    }
  };

  const handleShowHealthModal = async () => {
    if (typeof Swal?.fire !== 'function') return;
    const dark = document.documentElement.getAttribute('data-bs-theme') === 'dark';

    Swal.fire({
      title: 'Checking System Health...',
      html: '<div class="spinner-border text-info my-3" role="status"></div><p class="text-muted small">Querying database latency and exchange status...</p>',
      showConfirmButton: false,
      allowOutsideClick: false,
      background: dark ? '#1e293b' : '#ffffff',
      color: dark ? '#f8fafc' : '#1e293b',
    });

    try {
      const data = await fetchSystemHealth();

      const escapeHtml = (str) =>
        String(str ?? '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');

      const dbBadge =
        data?.database?.status === 'connected'
          ? `<span class="badge bg-success-subtle text-success border border-success-subtle">Connected (${data.database.latencyMs}ms)</span>`
          : '<span class="badge bg-danger-subtle text-danger border border-danger-subtle">Disconnected</span>';

      const cronStatusBadge = data?.scheduler?.isRunning
        ? `<span class="badge bg-primary-subtle text-primary border border-primary-subtle">Active (${escapeHtml(data.scheduler.scheduleType)})</span>`
        : '<span class="badge bg-secondary-subtle text-secondary border">Inactive</span>';

      const exchangesList =
        (data?.exchanges || [])
          .map((e) => {
            const safeName = escapeHtml(e.name);
            const safeCcxt = escapeHtml(e.ccxtId);
            const safeType = escapeHtml(e.type);
            return `<li class="d-flex justify-content-between py-1 border-bottom border-secondary-subtle small">
              <span><strong>${safeName}</strong> <span class="text-secondary">(${safeCcxt})</span></span>
              <span class="badge bg-info-subtle text-info border border-info-subtle">${safeType}</span>
            </li>`;
          })
          .join('') || '<li class="text-muted small">No exchanges registered</li>';

      const modalHtml = `
        <div class="text-start">
          <div class="row g-2 mb-3">
            <div class="col-6">
              <div class="p-2 rounded bg-body-tertiary border text-center">
                <div class="text-muted small">Database</div>
                <div class="mt-1">${dbBadge}</div>
              </div>
            </div>
            <div class="col-6">
              <div class="p-2 rounded bg-body-tertiary border text-center">
                <div class="text-muted small">Cron Polling</div>
                <div class="mt-1">${cronStatusBadge}</div>
              </div>
            </div>
          </div>

          <div class="p-2 rounded bg-body-tertiary border mb-3">
            <div class="d-flex justify-content-between align-items-center mb-1">
              <span class="fw-semibold small">📊 Watchlist Alert Counts</span>
              <span class="badge bg-secondary-subtle text-secondary border" style="font-size: 0.65rem;">
                ${data?.alerts?.scope === 'user' ? 'My Alerts' : 'Global'}
              </span>
            </div>
            <div class="d-flex justify-content-around text-center small py-1">
              <div><span class="text-secondary">Total:</span> <strong>${data?.alerts?.total ?? 0}</strong></div>
              <div><span class="text-success">Active:</span> <strong>${data?.alerts?.active ?? 0}</strong></div>
              <div><span class="text-danger">Triggered:</span> <strong>${data?.alerts?.triggered ?? 0}</strong></div>
            </div>
          </div>

          <div class="p-2 rounded bg-body-tertiary border mb-3">
            <div class="fw-semibold small mb-1">⏱️ Timestamps &amp; Sync</div>
            <ul class="list-unstyled mb-0 small text-secondary">
              <li><strong>Uptime:</strong> ${data?.uptimeSeconds ?? 0} seconds</li>
              <li><strong>Last Data Sync:</strong> ${data?.lastMarketDataSync ? new Date(data.lastMarketDataSync).toLocaleString() : 'N/A'}</li>
              <li><strong>Next Cron Poll:</strong> ${data?.scheduler?.nextSyncTime ? new Date(data.scheduler.nextSyncTime).toLocaleTimeString() : 'N/A'}</li>
            </ul>
          </div>

          <div class="p-2 rounded bg-body-tertiary border">
            <div class="fw-semibold small mb-1">🌐 Registered Exchanges</div>
            <ul class="list-unstyled mb-0">${exchangesList}</ul>
          </div>
        </div>
      `;

      await Swal.fire({
        title: '🩺 System Health & Status',
        html: modalHtml,
        icon: data?.status === 'ok' ? 'success' : 'warning',
        confirmButtonText: 'Close',
        confirmButtonColor: '#0d6efd',
        background: dark ? '#1e293b' : '#ffffff',
        color: dark ? '#f8fafc' : '#1e293b',
        width: '540px',
      });
    } catch (err) {
      Swal.fire({
        title: 'Health Check Failed',
        text: err?.response?.data?.error || err.message || 'Unable to check system health',
        icon: 'error',
        confirmButtonText: 'Close',
        background: dark ? '#1e293b' : '#ffffff',
        color: dark ? '#f8fafc' : '#1e293b',
      });
    }
  };

  const handleResetDatabase = async () => {
    if (typeof Swal?.fire === 'function') {
      const dark = document.documentElement.getAttribute('data-bs-theme') === 'dark';
      const confirmResult = await Swal.fire({
        title: '⚠️ Reset Database?',
        text: 'This will truncate all tables and re-seed default demo data. This action cannot be undone!',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Yes, Reset Database',
        cancelButtonText: 'Cancel',
        confirmButtonColor: '#dc3545',
        cancelButtonColor: '#6c757d',
        background: dark ? '#1e293b' : '#ffffff',
        color: dark ? '#f8fafc' : '#1e293b',
      });
      if (!confirmResult.isConfirmed) return;

      Swal.fire({
        title: 'Resetting Database...',
        html: '<div class="spinner-border text-danger my-3" role="status"></div><p class="text-muted small">Re-running seeds and truncating tables...</p>',
        showConfirmButton: false,
        allowOutsideClick: false,
        background: dark ? '#1e293b' : '#ffffff',
        color: dark ? '#f8fafc' : '#1e293b',
      });
    }

    try {
      await resetDatabaseAndReseed();
      if (typeof onAfterRefresh === 'function') {
        await onAfterRefresh();
      }
      if (typeof Swal?.fire === 'function') {
        const dark = document.documentElement.getAttribute('data-bs-theme') === 'dark';
        await Swal.fire({
          icon: 'success',
          title: 'Database Reset Complete',
          text: 'All tables re-seeded with fresh market assets and demo alerts.',
          timer: 1800,
          showConfirmButton: false,
          background: dark ? '#1e293b' : '#ffffff',
          color: dark ? '#f8fafc' : '#1e293b',
        });
      }
    } catch (err) {
      if (typeof Swal?.fire === 'function') {
        const dark = document.documentElement.getAttribute('data-bs-theme') === 'dark';
        Swal.fire({
          icon: 'error',
          title: 'Reset Failed',
          text: err?.response?.data?.error || err.message || 'Unable to reset database',
          background: dark ? '#1e293b' : '#ffffff',
          color: dark ? '#f8fafc' : '#1e293b',
        });
      }
    }
  };

  const handleSignOut = async () => {
    try {
      await logoutUser();
    } catch {
      // Proceed with local sign out even if network call fails
    }
    if (typeof onLogoutSuccess === 'function') {
      onLogoutSuccess();
    }
    setLocation('/login');
  };

  let sseBadgeText = 'Live Sync: Disconnected';
  let sseBadgeClass = 'border-danger text-danger';
  let sseDotClass = 'sse-dot sse-dot-offline me-1';

  if (!liveSyncEnabled || sseStatus === 'paused') {
    sseBadgeText = 'Live Sync: Paused';
    sseBadgeClass = 'border-warning text-warning';
    sseDotClass = 'sse-dot sse-dot-paused me-1';
  } else if (sseStatus === 'connecting') {
    sseBadgeText = 'Live Sync: Connecting...';
    sseBadgeClass = 'border-warning text-warning';
    sseDotClass = 'sse-dot sse-dot-paused me-1';
  } else if (sseStatus === 'connected') {
    sseBadgeText = 'Live Sync: Active';
    sseBadgeClass = 'border-success text-success';
    sseDotClass = 'sse-dot sse-dot-live me-1';
  }

  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-dark px-3 py-2 shadow-sm sticky-top no-print">
      <div className="container-fluid">
        <Link href="/" className="navbar-brand fw-bold d-flex align-items-center me-3 text-decoration-none">
          <span className="badge bg-warning text-dark me-2">D1</span>
          <span>CryptoAlert SG</span>
        </Link>

        {/* Mobile Quick Controls */}
        <div className="d-flex align-items-center gap-2 d-lg-none ms-auto me-2">
          <ThemeToggle compact />
        </div>

        <button
          className="navbar-toggler border-secondary-subtle py-1 px-2"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#navbarMainCollapse"
          aria-controls="navbarMainCollapse"
          aria-expanded="false"
          aria-label="Toggle navigation menu"
        >
          <span className="navbar-toggler-icon" />
        </button>

        <div className="collapse navbar-collapse mt-2 mt-lg-0" id="navbarMainCollapse">
          <div className="d-flex flex-column flex-lg-row align-items-stretch align-items-lg-center gap-2 gap-lg-3 ms-lg-auto">
            {/* Active Exchange Source Badge */}
            <div className="d-none d-lg-block text-light small me-1">
              <span className="text-secondary me-1">Source:</span>
              <span className="badge bg-success-subtle text-success border border-success-subtle px-2 py-1">
                {activeSourceLabel}
              </span>
            </div>

            {currentUser && (
              <>
                {/* Trader Actions: Real-Time SSE Stream Status & On/Off Toggle, Watchlist & Health */}
                <div className="d-flex flex-column flex-lg-row align-items-lg-center gap-2">
                  {/* Real-Time SSE Stream Status & On/Off Toggle */}
                  <div className="d-flex align-items-center gap-2">
                    <span
                      id="realtimeStatusBadge"
                      className={`badge bg-dark border ${sseBadgeClass} px-2 py-1 d-inline-flex align-items-center gap-1 shadow-sm`}
                      style={{ fontSize: '0.75rem' }}
                    >
                      <span
                        id="realtimeStatusDot"
                        className={sseDotClass}
                        aria-hidden="true"
                      />
                      <span id="realtimeStatusText">{sseBadgeText}</span>
                    </span>
                    <button
                      id="toggleRealtimeSync"
                      type="button"
                      className={`btn btn-sm py-1 px-2 fw-semibold shadow-sm d-flex align-items-center gap-1 ${
                        liveSyncEnabled
                          ? 'btn-outline-success active'
                          : 'btn-outline-secondary'
                      }`}
                      onClick={handleToggleLiveSyncClick}
                      title={
                        liveSyncEnabled
                          ? 'Click to Pause Live Sync'
                          : 'Click to Enable Live Sync'
                      }
                      aria-pressed={liveSyncEnabled}
                    >
                      <span>⚡</span>
                      <span className="d-none d-xl-inline">Live Sync</span>
                    </button>
                  </div>

                  {/* Watchlist Button */}
                  <button
                    type="button"
                    className="btn btn-outline-light btn-sm fw-semibold d-flex align-items-center justify-content-center gap-1 shadow-sm"
                    onClick={onOpenWatchlist}
                    title="Manage Cryptocurrency Watchlist & Portfolio"
                  >
                    <span>🪙</span>
                    <span>Watchlist</span>
                  </button>

                  {/* Gunbot Quant Backtest Lab Link */}
                  <Link
                    href="/backtest"
                    className="btn btn-outline-warning btn-sm fw-semibold d-flex align-items-center justify-content-center gap-1 shadow-sm text-decoration-none"
                    title="Open Gunbot Quant Strategy & Backtesting Lab"
                  >
                    <span>🧪</span>
                    <span>Backtest</span>
                  </Link>

                  {/* System Health Button */}
                  <button
                    type="button"
                    className="btn btn-outline-info btn-sm fw-semibold d-flex align-items-center justify-content-center gap-1 shadow-sm"
                    onClick={handleShowHealthModal}
                    title="View System Health & Status"
                  >
                    <span>🩺</span>
                    <span>Health</span>
                  </button>
                </div>
              </>
            )}

            {!currentUser && (
              <div className="d-flex align-items-center gap-2">
                <Link href="/login" className="btn btn-outline-warning btn-sm text-decoration-none">
                  Sign In
                </Link>
                <Link href="/register" className="btn btn-warning btn-sm text-dark fw-semibold text-decoration-none">
                  Register
                </Link>
              </div>
            )}
            {currentUser && (
              /* Unified User & Administration Profile Menu Dropdown (Right of Theme Button) */
              <div className="dropdown">
                <button
                  className="btn btn-sm btn-outline-secondary dropdown-toggle d-flex align-items-center gap-2 py-1 px-2 text-body bg-secondary-subtle border-secondary w-100 justify-content-between justify-content-lg-start"
                  type="button"
                  id="userMenuDropdown"
                  data-bs-toggle="dropdown"
                  aria-expanded="false"
                >
                  <span className="d-flex align-items-center gap-1">
                    <span>👤</span>
                    <strong className="text-body">{currentUser.username}</strong>
                    <span
                      className="badge bg-primary-subtle text-primary border border-primary-subtle ms-1"
                      style={{ fontSize: '0.65rem' }}
                    >
                      {isAdmin ? 'ADMIN' : 'TRADER'}
                    </span>
                  </span>
                </button>
                <ul
                  className="dropdown-menu dropdown-menu-end shadow-sm"
                  aria-labelledby="userMenuDropdown"
                >
                  {/* Tier 1: User Settings */}
                  <li className="dropdown-header text-uppercase small fw-bold text-secondary">
                    User Settings
                  </li>
                  <li>
                    <Link
                      href="/profile"
                      className="dropdown-item d-flex align-items-center gap-2 text-decoration-none"
                    >
                      <span>⚙️</span>
                      <span>Edit Profile</span>
                    </Link>
                  </li>
                  <li>
                    <button
                      type="button"
                      className="dropdown-item d-flex align-items-center gap-2"
                      onClick={onOpenNotificationPrefs}
                    >
                      <span>🔔</span>
                      <span>Alert Preferences</span>
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      className="dropdown-item d-flex align-items-center gap-2"
                      onClick={onOpenApiTokens}
                    >
                      <span>🔑</span>
                      <span>Personal API Tokens</span>
                    </button>
                  </li>
                  <li>
                    <Link
                      href="/api-docs"
                      className="dropdown-item d-flex align-items-center gap-2 text-decoration-none"
                    >
                      <span>📖</span>
                      <span>REST API Docs (Swagger)</span>
                    </Link>
                  </li>

                  {/* Tier 2: Administration (Role-Gated: ADMIN only) */}
                  {isAdmin && (
                    <>
                      <li>
                        <hr className="dropdown-divider" />
                      </li>
                      <li className="dropdown-header text-uppercase small fw-bold text-secondary">
                        Administration
                      </li>
                      <li>
                        <button
                          type="button"
                          className="dropdown-item d-flex align-items-center gap-2"
                          onClick={handleRefreshPrices}
                          disabled={refreshing}
                        >
                          <span>{refreshing ? '⏳' : '🔄'}</span>
                          <span>{refreshing ? 'Syncing...' : 'Refresh D1 Prices'}</span>
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          className="dropdown-item d-flex align-items-center gap-2"
                          onClick={() => onOpenAdminModal && onOpenAdminModal('exchanges')}
                        >
                          <span>🏦</span>
                          <span>Manage Exchanges</span>
                        </button>
                      </li>
                    </>
                  )}

                  {/* Tier 3: Danger Zone & Sign Out */}
                  {isAdmin && (
                    <>
                      <li>
                        <hr className="dropdown-divider" />
                      </li>
                      <li>
                        <button
                          type="button"
                          className="dropdown-item text-danger fw-semibold d-flex align-items-center gap-2"
                          onClick={handleResetDatabase}
                        >
                          <span>⚠️</span>
                          <span>Reset &amp; Re-Seed Database</span>
                        </button>
                      </li>
                    </>
                  )}
                  <li>
                    <hr className="dropdown-divider" />
                  </li>
                  <li>
                    <button
                      type="button"
                      className="dropdown-item text-danger d-flex align-items-center gap-2"
                      onClick={handleSignOut}
                    >
                      <span>🚪</span>
                      <span>Sign Out</span>
                    </button>
                  </li>
                </ul>
              </div>
            )}
            {/* Desktop Theme Switcher */}
            <div className="d-none d-lg-block">
              <ThemeToggle />
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
}

Navbar.propTypes = {
  onToggleLiveSync: PropTypes.func,
  onOpenWatchlist: PropTypes.func,
  onOpenNotificationPrefs: PropTypes.func,
  onOpenApiTokens: PropTypes.func,
  onOpenAdminModal: PropTypes.func,
  onAfterRefresh: PropTypes.func,
  onLogoutSuccess: PropTypes.func,
};
