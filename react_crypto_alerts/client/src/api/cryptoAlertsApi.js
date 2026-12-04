/**
 * @file Centralized Axios HTTP Client & API Endpoint Helpers
 * @description All frontend requests flow through this Axios instance (`baseURL: '/api'`, `withCredentials: true`)
 * with an optional Personal Access Token (PAT) / JWT Bearer interceptor.
 * @module api/cryptoAlertsApi
 */

import axios from 'axios';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || '/api';

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

// Optional Bearer token interceptor for session token or PAT override
apiClient.interceptors.request.use((config) => {
  try {
    const patToken = localStorage.getItem('crypto_alerts_pat');
    if (patToken && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${patToken}`;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return config;
});

// ==========================================
// 1. Authentication & Profile Endpoints
// ==========================================

export async function loginUser(credentials) {
  const { data } = await apiClient.post('/auth/login', credentials);
  return data;
}

export async function registerUser(payload) {
  const { data } = await apiClient.post('/auth/register', payload);
  return data;
}

export async function logoutUser() {
  const { data } = await apiClient.post('/auth/logout');
  return data;
}

export async function fetchCurrentUser() {
  const { data } = await apiClient.get('/auth/me');
  return data;
}

export async function fetchUserProfile() {
  const { data } = await apiClient.get('/profile');
  return data;
}

export async function updateUserProfile(payload) {
  const { data } = await apiClient.put('/profile', payload);
  return data;
}

// ==========================================
// 2. Dashboard, Market Sync & Chart Data
// ==========================================

export async function fetchDashboardData(params = {}) {
  const { data } = await apiClient.get('/dashboard', { params });
  return data;
}

export async function refreshMarketPrices() {
  const { data } = await apiClient.post('/refresh');
  return data;
}

export async function fetchAssetChartData(assetId, params = {}) {
  const { data } = await apiClient.get(`/assets/${assetId}/chart-data`, { params });
  return data;
}

// ==========================================
// 3. Price & Technical Indicator Alerts CRUD
// ==========================================

export async function fetchAlerts(params = {}) {
  const { data } = await apiClient.get('/alerts', { params });
  return data;
}

export async function createAlert(payload) {
  const { data } = await apiClient.post('/alerts', payload);
  return data;
}

export async function updateAlert(alertId, payload) {
  const { data } = await apiClient.put(`/alerts/${alertId}`, payload);
  return data;
}

export async function toggleAlertTrigger(alertId, isTriggered) {
  const payload = isTriggered !== undefined ? { is_triggered: isTriggered } : {};
  const { data } = await apiClient.post(`/alerts/${alertId}/toggle`, payload);
  return data;
}

export async function deleteAlert(alertId) {
  const { data } = await apiClient.delete(`/alerts/${alertId}`);
  return data;
}

export async function fetchAlertEvents(alertId) {
  const { data } = await apiClient.get(`/alerts/${alertId}/events`);
  return data;
}

// ==========================================
// 4. Watchlist, Market Catalog & Portfolio
// ==========================================

export async function fetchWatchlistAssets() {
  const { data } = await apiClient.get('/assets');
  return data;
}

export async function addWatchlistAsset(payload) {
  const { data } = await apiClient.post('/assets', payload);
  return data;
}

export async function removeWatchlistAsset(assetId) {
  const { data } = await apiClient.delete(`/assets/${assetId}`);
  return data;
}

export async function fetchMarketCatalog(searchQuery = '') {
  const params = searchQuery ? { q: searchQuery } : {};
  const { data } = await apiClient.get('/markets/catalog', { params });
  return data;
}

export async function reorderWatchlist(items) {
  const { data } = await apiClient.post('/watchlist/reorder', { items });
  return data;
}

export async function updatePortfolioHoldings(assetId, payload) {
  const { data } = await apiClient.post(`/watchlist/${assetId}/portfolio`, payload);
  return data;
}

// ==========================================
// 5. Coin Deep Analysis & 200W SMA Reports
// ==========================================

export async function runCoinDeepAnalysis(assetId, exchangeId = 1) {
  const { data } = await apiClient.post(`/assets/${assetId}/analysis`, {
    exchange_id: exchangeId,
  });
  return data;
}

export async function fetchLatestCoinAnalysis(assetId) {
  const { data } = await apiClient.get(`/assets/${assetId}/analysis/latest`);
  return data;
}

export async function fetchAnalysisReportById(reportId) {
  const { data } = await apiClient.get(`/reports/${reportId}.json`);
  return data;
}

// ==========================================
// 6. Notifications & Personal Access Tokens
// ==========================================

export async function fetchNotificationPreferences() {
  const { data } = await apiClient.get('/notifications/preferences');
  return data;
}

export async function saveNotificationPreferences(payload) {
  const { data } = await apiClient.post('/notifications/preferences', payload);
  return data;
}

export async function sendTestNotification(payload) {
  const { data } = await apiClient.post('/notifications/test', payload);
  return data;
}

export async function fetchNotificationLogs() {
  const { data } = await apiClient.get('/notifications/logs');
  return data;
}

export async function fetchApiTokens() {
  const { data } = await apiClient.get('/tokens');
  return data;
}

export async function createApiToken(payload) {
  const { data } = await apiClient.post('/tokens', payload);
  return data;
}

export async function revokeApiToken(tokenId) {
  const { data } = await apiClient.delete(`/tokens/${tokenId}`);
  return data;
}

// ==========================================
// 7. Admin System Diagnostics & OpenAPI Spec
// ==========================================

export async function fetchSystemHealth() {
  const { data } = await apiClient.get('/health');
  return data;
}

export async function fetchAdminHealthDetail() {
  const { data } = await apiClient.get('/admin/health/detail');
  return data;
}

export async function fetchAdminExchanges() {
  const { data } = await apiClient.get('/admin/exchanges');
  return data;
}

export async function createAdminExchange(payload) {
  const { data } = await apiClient.post('/admin/exchanges', payload);
  return data;
}

export async function updateAdminExchange(exchangeId, payload) {
  const { data } = await apiClient.put(`/admin/exchanges/${exchangeId}`, payload);
  return data;
}

export async function fetchAdminMasterAssets() {
  const { data } = await apiClient.get('/admin/assets');
  return data;
}

export async function deleteAdminMasterAsset(assetId) {
  const { data } = await apiClient.delete(`/admin/assets/${assetId}`);
  return data;
}

export async function resetDatabaseAndReseed() {
  const { data } = await apiClient.post('/admin/reset');
  return data;
}

export async function fetchOpenApiSpec() {
  const { data } = await apiClient.get('/openapi.json');
  return data;
}

// ==========================================
// 8. Gunbot Quant (GQ) Strategies & Backtesting
// ==========================================

export async function fetchStrategiesCatalog() {
  const { data } = await apiClient.get('/strategies/catalog');
  return data;
}

export async function fetchSavedStrategies() {
  const { data } = await apiClient.get('/strategies');
  return data;
}

export async function saveStrategyPreset(payload) {
  const { data } = await apiClient.post('/strategies', payload);
  return data;
}

export async function deleteStrategyPreset(strategyId) {
  const { data } = await apiClient.delete(`/strategies/${strategyId}`);
  return data;
}

export async function runBacktest(payload) {
  const { data } = await apiClient.post('/backtest/run', payload);
  return data;
}

export async function compareBacktestStrategies(payload) {
  const { data } = await apiClient.post('/backtest/compare', payload);
  return data;
}

export async function fetchBacktestHistory() {
  const { data } = await apiClient.get('/backtest/history');
  return data;
}

// ==========================================
// 9. Single-Resource Strategy CRUD (/api/strategy)
// ==========================================

export async function fetchStrategies(params = {}) {
  const { data } = await apiClient.get('/strategy', { params });
  return data;
}

export async function fetchStrategyById(strategyId) {
  const { data } = await apiClient.get(`/strategy/${strategyId}`);
  return data;
}

export async function createStrategy(payload) {
  const { data } = await apiClient.post('/strategy', payload);
  return data;
}

export async function updateStrategy(strategyId, payload) {
  const { data } = await apiClient.put(`/strategy/${strategyId}`, payload);
  return data;
}

export async function patchStrategy(strategyId, payload) {
  const { data } = await apiClient.patch(`/strategy/${strategyId}`, payload);
  return data;
}

export async function deleteStrategy(strategyId) {
  const { data } = await apiClient.delete(`/strategy/${strategyId}`);
  return data;
}

export default apiClient;
