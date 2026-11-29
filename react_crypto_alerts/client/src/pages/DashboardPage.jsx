/**
 * @file Main Split-View Trading & Alerting Dashboard Page (`wouter` `/` route)
 * @description Coordinates initial dashboard fetch (`GET /api/dashboard`), real-time SSE Live Sync
 * (`useRealtimeStream`), KPI Strip, Alert Form, Filterable Alerts Table, ApexCharts Candlestick Panel,
 * Recent Audit Events timeline, and all 6 Feature Modals.
 * @module pages/DashboardPage
 */

import { useState, useEffect, useCallback } from 'react';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import {
  currentUserAtom,
  assetsAtom,
  exchangesAtom,
  alertsAtom,
  recentEventsAtom,
  usersListAtom,
  lastSourceAtom,
  selectedExchangeIdAtom,
} from '../atoms/cryptoAlertsAtoms.js';
import { fetchDashboardData } from '../api/cryptoAlertsApi.js';
import Navbar from '../components/common/Navbar.jsx';
import KpiStrip from '../components/common/KpiStrip.jsx';
import AlertForm from '../components/alerts/AlertForm.jsx';
import AlertsTable from '../components/alerts/AlertsTable.jsx';
import PriceChartPanel from '../components/charts/PriceChartPanel.jsx';
import CoinAnalysisModal from '../components/analysis/CoinAnalysisModal.jsx';
import WatchlistModal from '../components/watchlist/WatchlistModal.jsx';
import AlertAuditModal from '../components/alerts/AlertAuditModal.jsx';
import NotificationPrefsModal from '../components/settings/NotificationPrefsModal.jsx';
import ApiTokensModal from '../components/settings/ApiTokensModal.jsx';
import AdminSystemModal from '../components/settings/AdminSystemModal.jsx';

export default function DashboardPage() {
  const setCurrentUser = useSetAtom(currentUserAtom);
  const setAssets = useSetAtom(assetsAtom);
  const setExchanges = useSetAtom(exchangesAtom);
  const setAlerts = useSetAtom(alertsAtom);
  const [recentEvents, setRecentEvents] = useAtom(recentEventsAtom);
  const setUsersList = useSetAtom(usersListAtom);
  const setLastSource = useSetAtom(lastSourceAtom);
  const selectedExchangeId = useAtomValue(selectedExchangeIdAtom);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);
  const [chartRefreshCount, setChartRefreshCount] = useState(0);

  // Ephemeral modal open states
  const [analyzingAsset, setAnalyzingAsset] = useState(null);
  const [showWatchlistModal, setShowWatchlistModal] = useState(false);
  const [auditAlert, setAuditAlert] = useState(null);
  const [showNotifPrefsModal, setShowNotifPrefsModal] = useState(false);
  const [showApiTokensModal, setShowApiTokensModal] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminInitialTab, setAdminInitialTab] = useState('health');

  const loadDashboard = useCallback(async () => {
    setErrorMsg(null);
    try {
      const data = await fetchDashboardData();
      if (data.currentUser) setCurrentUser(data.currentUser);
      setAssets(Array.isArray(data.assets) ? data.assets : []);
      setExchanges(Array.isArray(data.exchanges) ? data.exchanges : []);
      setAlerts(Array.isArray(data.alerts) ? data.alerts : []);
      setRecentEvents(Array.isArray(data.recentEvents) ? data.recentEvents : []);
      setUsersList(Array.isArray(data.users) ? data.users : []);
      if (data.lastSource) setLastSource(data.lastSource);
      setChartRefreshCount((c) => c + 1);
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.error || err.message || 'Unable to load dashboard data'
      );
    } finally {
      setLoading(false);
    }
  }, [
    setCurrentUser,
    setAssets,
    setExchanges,
    setAlerts,
    setRecentEvents,
    setUsersList,
    setLastSource,
  ]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  return (
    <>
      <Navbar
        onOpenWatchlist={() => setShowWatchlistModal(true)}
        onOpenNotificationPrefs={() => setShowNotifPrefsModal(true)}
        onOpenApiTokens={() => setShowApiTokensModal(true)}
        onOpenAdminModal={(tab = 'health') => {
          setAdminInitialTab(typeof tab === 'string' ? tab : 'health');
          setShowAdminModal(true);
        }}
        onAfterRefresh={loadDashboard}
        onLogoutSuccess={() => setCurrentUser(null)}
      />

      <main className="container-fluid px-4 py-4">
        {errorMsg && (
          <div className="alert alert-danger d-flex justify-content-between align-items-center mb-3">
            <span>{errorMsg}</span>
            <button
              type="button"
              className="btn btn-sm btn-outline-danger"
              onClick={loadDashboard}
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="text-center py-5 text-secondary">
            <div className="spinner-border text-primary mb-2" role="status" />
            <div>Loading market watchlist, candlesticks &amp; alerts...</div>
          </div>
        ) : (
          <>
            {/* Top Watchlist & Portfolio KPI Cards Strip */}
            <KpiStrip
              onAnalyzeAsset={(asset) => setAnalyzingAsset(asset)}
              onOpenWatchlist={() => setShowWatchlistModal(true)}
            />

            {/* Full-Width Workspace: AlertsTable, Chart & Audit Events */}
            <div className="row g-4">
              <section className="col-12">
                <AlertsTable
                  onViewAuditHistory={(alert) => setAuditAlert(alert)}
                  onAlertsChanged={loadDashboard}
                />

                <PriceChartPanel refreshTrigger={chartRefreshCount} />

                {/* Recent Lifecycle Audit Events Strip */}
                {recentEvents.length > 0 && (
                  <div className="card shadow-sm mt-4">
                    <div className="card-header bg-body-tertiary py-2 d-flex justify-content-between align-items-center">
                      <h6 className="card-title fw-bold m-0 text-body">
                        🕒 Recent Alert Lifecycle Events
                      </h6>
                      <span className="badge bg-secondary-subtle text-secondary border">
                        Last {Math.min(recentEvents.length, 5)} Events
                      </span>
                    </div>
                    <ul className="list-group list-group-flush small">
                      {recentEvents.slice(0, 5).map((ev) => (
                        <li
                          key={ev.id}
                          className="list-group-item d-flex justify-content-between align-items-center py-2"
                        >
                          <div>
                            <span className="badge bg-secondary-subtle text-secondary border me-2">
                              {ev.event_type}
                            </span>
                            <strong className="me-2">{ev.asset_symbol}</strong>
                            <span className="text-secondary">{ev.message}</span>
                          </div>
                          <small className="text-secondary">
                            {ev.created_at
                              ? new Date(ev.created_at).toLocaleTimeString()
                              : ''}
                          </small>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </main>

      {/* Feature Modals */}
      <AlertForm modal onAlertSaved={loadDashboard} />

      <CoinAnalysisModal
        show={Boolean(analyzingAsset)}
        asset={analyzingAsset}
        exchangeId={selectedExchangeId || 1}
        onClose={() => setAnalyzingAsset(null)}
      />

      <WatchlistModal
        show={showWatchlistModal}
        onClose={() => setShowWatchlistModal(false)}
        onWatchlistUpdated={loadDashboard}
      />

      <AlertAuditModal
        show={Boolean(auditAlert)}
        alert={auditAlert}
        onClose={() => setAuditAlert(null)}
      />

      <NotificationPrefsModal
        show={showNotifPrefsModal}
        onClose={() => setShowNotifPrefsModal(false)}
      />

      <ApiTokensModal
        show={showApiTokensModal}
        onClose={() => setShowApiTokensModal(false)}
      />

      <AdminSystemModal
        show={showAdminModal}
        initialTab={adminInitialTab}
        onClose={() => setShowAdminModal(false)}
        onSystemChanged={loadDashboard}
      />
    </>
  );
}
