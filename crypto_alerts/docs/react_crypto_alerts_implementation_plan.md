# Implementation Plan: React + Express Migration (`react_crypto_alerts`)

**Source Reference**: [`crypto_alerts/docs/TECHNICAL_DOCUMENTATION.md`](file:///home/leekwan/code/cico/crypto_alerts/docs/TECHNICAL_DOCUMENTATION.md)  
**Coding Standards**: [`AGENTS.md`](file:///home/leekwan/code/cico/AGENTS.md)  
**Target Directory**: `/home/leekwan/code/cico/react_crypto_alerts`
**UI**: ![UI](price_alert_system.png)
---

## 1. Executive Summary & Migration Goal

This plan details the step-by-step migration of the **Crypto Daily Alerts & Market Intelligence Platform** from the Server-Side Rendered (SSR) EJS architecture in `crypto_alerts/` into a decoupled **React 19 Single-Page Application (SPA) + Express 5 REST API** monorepo inside `react_crypto_alerts/`.

All 11 MariaDB tables (`crypto_alerts_db`), 11 domain services (`priceService`, `indicatorService`, `sentimentService`, `analysisService`, `geminiService`, `notificationService`, `sseService`, `authService`, `tokenService`, `cryptoService`, `schedulerService`), security controls (`scrypt`, `HS256` JWT cookies, `SHA-256` `cpat_...` Personal Access Tokens, `AES-256-GCM` encryption, RBAC), and real-time Server-Sent Events (SSE) are preserved while upgrading the frontend to follow every standard in [`AGENTS.md`](file:///home/leekwan/code/cico/AGENTS.md):
- **React 19 + Vite** (`client/`)
- **`wouter`** for client-side routing (`Switch`, `Route`, `Link`, `useLocation`)
- **`jotai`** for atomic & derived state (`cryptoAlertsAtoms.js`)
- **`axios`** for centralized HTTP calls (`cryptoAlertsApi.js`)
- **`formik` + `yup`** for form state & domain validation (`AlertForm.jsx`, `LoginPage.jsx`, `RegisterPage.jsx`, `ProfilePage.jsx`)
- **`prop-types`** on all reusable components
- **Bootstrap 5.3 + Bootstrap Icons + `sweetalert2` + `apexcharts`**
- **Vitest + `@testing-library/react`** (`client/src/tests/*.test.jsx`) and **`node:test`** (`server/test/*.test.js`)

---

## 2. Target Monorepo Architecture (`react_crypto_alerts/`)

```mermaid
flowchart LR
    subgraph Client["react_crypto_alerts/client (React 19 + Vite, Port 5173)"]
        Wouter["Wouter Router (App.jsx)\n/ | /login | /register | /profile\n/reports/:id/print | /api-docs"]
        Jotai["Jotai Atomic State\n(cryptoAlertsAtoms.js)"]
        Formik["Formik + Yup Forms\n(AlertForm, Auth, Profile, Portfolio)"]
        Apex["ApexCharts Candlestick Panel\n(1H, 4H, 1D, 1W + Alert Annotations)"]
        SSEHook["useRealtimeStream Hook\n(EventSource /api/stream)"]
        Axios["Axios Client\n(cryptoAlertsApi.js -> /api)"]
    end

    subgraph Server["react_crypto_alerts/server (Node.js + Express 5, Port 3000)"]
        CORS["CORS + Cookie + Bearer PAT\nAuth Middleware (authMiddleware.js)"]
        APIRoutes["JSON REST API Routes\n(routes/alertRoutes.js)"]
        Services["11 Core Domain Services\n(price, indicator, sentiment, analysis,\nnotification, sse, auth, token, crypto, gemini, scheduler)"]
    end

    subgraph Database["MariaDB / MySQL (crypto_alerts_db)"]
        Tables[("11 Normalized Tables\n(users, exchanges, assets, price_alerts,\nasset_ohlcv, user_watchlist, alert_events,\nuser_notification_preferences, notification_log,\napi_tokens, asset_analysis_reports)")]
    end

    Wouter --> Jotai
    Formik --> Axios
    Apex --> Axios
    SSEHook -->|"GET /api/stream (SSE)"| APIRoutes
    Axios -->|"Vite Proxy /api -> :3000"| CORS
    CORS --> APIRoutes
    APIRoutes --> Services
    Services --> Tables
```

### 2.1 Directory Layout

```text
react_crypto_alerts/
├── package.json                                  # Root workspace helper scripts (dev, test, seed, build)
├── server/                                       # Express 5 Backend (CommonJS)
│   ├── .env.example
│   ├── index.js                                  # Express 5 API server, CORS (credentials: true), SPA fallback, error handler
│   ├── package.json
│   ├── seed.js                                   # Idempotent DB seeder (250d & 208w Monday-aligned OHLCV candles)
│   ├── config/
│   │   ├── chartConfig.js
│   │   └── db.js
│   ├── data/
│   │   ├── fallback_d1.json
│   │   └── market_catalog.json
│   ├── docs/
│   │   └── openapi.json
│   ├── middleware/
│   │   └── authMiddleware.js
│   ├── routes/
│   │   └── alertRoutes.js                        # Pure JSON REST API + SSE (/api/stream) + CSV/JSON Exports
│   ├── services/                                 # All 11 domain services from crypto_alerts/services/
│   │   ├── analysisService.js
│   │   ├── authService.js
│   │   ├── cryptoService.js
│   │   ├── geminiService.js
│   │   ├── indicatorService.js
│   │   ├── notificationService.js
│   │   ├── priceService.js
│   │   ├── schedulerService.js
│   │   ├── sentimentService.js
│   │   ├── sseService.js
│   │   └── tokenService.js
│   ├── sql/
│   │   ├── schema.sql
│   │   └── 001_... to 015_...sql
│   └── test/
│       ├── auth.test.js
│       ├── integration.test.js
│       ├── notification.test.js
│       ├── routes.test.js
│       └── unit.test.js
└── client/                                       # React 19 + Vite Frontend (ESM)
    ├── index.html
    ├── package.json
    ├── vite.config.js                            # Proxies /api to http://localhost:3000 + Vitest jsdom config
    ├── eslint.config.js
    └── src/
        ├── main.jsx
        ├── App.jsx                               # Wouter <Switch> & <Route> definitions + auth bootstrap
        ├── index.css                             # Dark/Light theme CSS variables, ticker animations, @media print styles
        ├── api/
        │   └── cryptoAlertsApi.js                # Centralized Axios instance (baseURL: '/api', withCredentials: true)
        ├── atoms/
        │   └── cryptoAlertsAtoms.js              # Jotai base & derived atoms (*Atom suffix)
        ├── hooks/
        │   └── useRealtimeStream.js              # EventSource hook for /api/stream SSE live updates
        ├── components/
        │   ├── common/
        │   │   ├── Navbar.jsx                    # Navigation, Live Sync toggle, Refresh D1, Modals & Admin triggers
        │   │   ├── ThemeToggle.jsx               # Light / Dark / Auto theme switcher
        │   │   └── KpiStrip.jsx                  # Asset ticker cards, 24h %, portfolio P/L badge, 🔍 Analyze button
        │   ├── charts/
        │   │   └── PriceChartPanel.jsx           # ApexCharts candlestick + volume bar chart, timeframe (1H/4H/1D/1W), annotations
        │   ├── alerts/
        │   │   ├── AlertForm.jsx                 # Formik + Yup form for Price, 24h %, Trailing Stop, RSI, SMA Cross, Volume Spike
        │   │   ├── AlertsTable.jsx               # Filterable watchlist alerts table with Edit, Toggle/Re-Arm, Delete, Audit Trail
        │   │   └── AlertAuditModal.jsx           # Lifecycle timeline modal (/api/alerts/:id/events)
        │   ├── watchlist/
        │   │   └── WatchlistModal.jsx            # Catalog pair search, add/remove asset, pin/reorder, portfolio holding_qty & avg_cost
        │   ├── analysis/
        │   │   └── CoinAnalysisModal.jsx         # Deep Coin Analysis & 200W SMA Buy Option modal + 1-click alert prefill
        │   └── settings/
        │       ├── NotificationPrefsModal.jsx    # Telegram, Discord, Email, Quiet Hours & Test Notification modal
        │       ├── ApiTokensModal.jsx            # Personal Access Token (cpat_...) generator & revocation modal
        │       └── AdminSystemModal.jsx          # RBAC Admin modal: System Health, Exchange Manager, Master Asset Registry
        ├── pages/
        │   ├── DashboardPage.jsx                 # Main split-view trading & alerting workspace
        │   ├── LoginPage.jsx                     # Formik + Yup login page
        │   ├── RegisterPage.jsx                  # Formik + Yup trader registration page
        │   ├── ProfilePage.jsx                   # Formik + Yup account & password management page
        │   ├── ReportPrintPage.jsx               # Printable / Save-as-PDF (@media print) Deep Analysis report page
        │   └── ApiDocsPage.jsx                   # Interactive OpenAPI 3.0 documentation viewer
        └── tests/
            ├── setupTests.js
            ├── KpiStrip.test.jsx
            ├── AlertForm.test.jsx
            ├── AlertsTable.test.jsx
            └── CoinAnalysisModal.test.jsx
```

---

## 3. Backend API Enhancements (`react_crypto_alerts/server/`)

To support the React SPA cleanly while maintaining 100% backward compatibility with the existing 97 backend tests and OpenAPI specification, `server/routes/alertRoutes.js` will provide JSON API endpoints for all dashboard state and mutations:

| Endpoint | Method | Purpose for React SPA | Auth / Scope |
| :--- | :--- | :--- | :--- |
| `/api/auth/login` | `POST` | Authenticates `{ username, password }`, sets `jwt_token` HttpOnly cookie, and returns `{ success: true, user, token }` JSON. | Public |
| `/api/auth/register` | `POST` | Registers new trader account, seeds default watchlist (`BTC/USDT`, `ETH/USDT`, `SOL/USDT`), sets `jwt_token` cookie, returns `{ success: true, user }`. | Public |
| `/api/auth/logout` | `POST` | Clears `jwt_token` cookie and returns `{ success: true }`. | Public |
| `/api/auth/me` | `GET` | Returns currently authenticated user profile `{ success: true, user }` (or `401` if unauthenticated). | `requireAuth` |
| `/api/profile` | `PUT` / `POST` | Updates user email and/or password, re-issues `jwt_token` cookie, returns updated `user`. | `requireAuth` |
| `/api/dashboard` | `GET` | Returns complete initial dashboard payload in one round-trip: `{ success: true, currentUser, assets, exchanges, alerts, users, portfolioSummary, lastSource }`. | `requireAuth` + `read:alerts` |
| `/api/alerts` | `GET` / `POST` | Lists or creates price/indicator alerts (`PRICE`, `PCT_CHANGE_24H`, `TRAILING_STOP`, `RSI_14`, `SMA_CROSS`, `VOLUME_SPIKE`). | `requireAuth` + `read:alerts` / `write:alerts` |
| `/api/alerts/:id` | `PUT` / `DELETE` | Updates or deletes an alert owned by the user (IDOR-guarded). | `requireAuth` + `write:alerts` |
| `/api/alerts/:id/toggle` | `POST` | Acknowledges or re-arms an alert (`is_triggered` toggle + records `RE-ARMED` event in `alert_events`). | `requireAuth` + `write:alerts` |
| `/api/alerts/:id/events` | `GET` | Retrieves alert lifecycle audit trail (`CREATED`, `TRIGGERED`, `RE-ARMED`, `NOTIFIED`, `FAILED`). | `requireAuth` |
| `/api/assets` | `POST` | Validates and adds a new crypto pair to `assets` & `user_watchlist`, seeding initial OHLCV candles. | `requireAuth` |
| `/api/assets/:id` | `DELETE` | Removes an asset from the user's watchlist. | `requireAuth` |
| `/api/assets/:id/chart-data` | `GET` | Returns multi-timeframe (`1h`, `4h`, `1d`, `1w`) OHLCV candlestick + volume series, active alert target annotations, and trigger point markers. | `requireAuth` |
| `/api/assets/:id/analysis` | `POST` / `GET` | Executes Coin Deep Analysis (RSI, MACD, Bollinger Bands, ATR, 200W SMA, Fear & Greed, Gemini commentary) and returns report + `buyOption`. | `requireAuth` + `read:alerts` |
| `/api/assets/:id/analysis/latest` | `GET` | Retrieves most recent cached analysis report for `:id`. | `requireAuth` + `read:alerts` |
| `/api/reports/:id.json` | `GET` | Returns full structured JSON report by report ID (used by `ReportPrintPage.jsx` and JSON download). | `requireAuth` + `read:alerts` |
| `/api/markets/catalog` | `GET` | Searches verified market catalog pairs with `is_on_watchlist` flags. | `requireAuth` |
| `/api/watchlist/reorder` | `POST` | Saves custom sort order and `is_pinned` status for watchlist assets. | `requireAuth` |
| `/api/watchlist/:id/portfolio` | `POST` | Saves `holding_qty` and `avg_cost` for unrealised P/L calculation. | `requireAuth` |
| `/api/notifications/preferences` | `GET` / `POST` | Reads/saves encrypted Telegram, Discord, Email targets and Quiet Hours settings. | `requireAuth` |
| `/api/notifications/test` | `POST` | Dispatches an immediate test alert across the selected channel. | `requireAuth` |
| `/api/notifications/logs` | `GET` | Retrieves masked notification delivery history & retry statuses. | `requireAuth` |
| `/api/tokens` | `GET` / `POST` / `DELETE` | Lists, generates (`cpat_...`), or revokes scoped Personal Access Tokens. | `requireAuth` |
| `/api/stream` | `GET` | Establishes Server-Sent Events (SSE) stream for `price_update`, `alert_triggered`, and `kpi_update`. | `requireAuth` |
| `/api/alerts.csv` & `/api/alerts.json` | `GET` | Exports filtered alerts as downloadable CSV or JSON. | `requireAuth` + `read:alerts` |
| `/api/refresh` | `POST` | Triggers immediate multi-exchange D1 & OHLCV synchronization. | `requireAuth` |
| `/api/admin/*` | `GET` / `POST` / `DELETE` | Admin health detail, exchange management, master asset registry, and DB re-seed (`/api/admin/reset`). | `requireAuth` + `requireRole('ADMIN')` |

---

## 4. Frontend Design Specification (`react_crypto_alerts/client/`)

### 4.1 Jotai State Architecture (`src/atoms/cryptoAlertsAtoms.js`)
Following `AGENTS.md` §3.3, all shared state resides in `cryptoAlertsAtoms.js` with a `*Atom` suffix:

- **Base Atoms**:
  - `currentUserAtom = atom(null)` — `{ id, username, email, role }`
  - `authLoadingAtom = atom(true)` — Initial session verification flag
  - `assetsAtom = atom([])` — User watchlist assets with `last_d1_close`, `change_24h_pct`, `holding_qty`, `avg_cost`, `unrealised_pl`, `is_pinned`, `sort_order`
  - `exchangesAtom = atom([])` — Active exchanges (`OKX Singapore`, `Binance`, etc.)
  - `alertsAtom = atom([])` — Watchlist price & indicator alerts
  - `usersListAtom = atom([])` — List of traders for filter dropdown
  - `selectedAssetIdAtom = atom(1)` — Active asset selected in the candlestick chart
  - `selectedTimeframeAtom = atom('1d')` — Active chart timeframe (`'1h' | '4h' | '1d' | '1w'`)
  - `selectedDaysAtom = atom(30)` — Chart lookback window (`7 | 30 | 180`)
  - `editingAlertAtom = atom(null)` — Alert currently loaded into `AlertForm.jsx` (or pre-filled from 200W SMA Buy Option)
  - `filtersAtom = atom({ userId: '', status: '', search: '' })` — Watchlist table filter criteria
  - `liveSyncEnabledAtom = atom(localStorage.getItem('crypto_alerts_live_sync') !== 'false')` — Real-time SSE toggle state
  - `sseStatusAtom = atom('disconnected')` — `'connected' | 'paused' | 'disconnected'`
  - `themeAtom = atom(localStorage.getItem('theme') || 'auto')` — `'light' | 'dark' | 'auto'`

- **Derived Read-Only Atoms**:
  - `filteredAlertsAtom = atom((get) => ...)` — Filters `alertsAtom` by `filtersAtom` (`userId`, `is_triggered` status, and search query on symbol/condition).
  - `portfolioSummaryAtom = atom((get) => ...)` — Aggregates `totalValue`, `totalCost`, `totalPl`, `totalPlPct`, and `hasHoldings` from `assetsAtom`.
  - `kpiMetricsAtom = atom((get) => ...)` — Computes `totalPairs`, `activeAlertsCount`, and `triggeredAlertsCount`.

### 4.2 Formik + Yup Schemas (`src/components/alerts/AlertForm.jsx`)
Following `AGENTS.md` §3.5, `AlertForm.jsx` uses `<Formik enableReinitialize>`, `<Form>`, `<Field>`, and `<ErrorMessage>` with a dynamic Yup schema:
- `asset_id`: `Yup.number().integer().positive().required('Please select an asset')`
- `exchange_id`: `Yup.number().integer().positive().required('Please select an exchange')`
- `condition_metric`: `Yup.string().oneOf(['PRICE', 'PCT_CHANGE_24H', 'TRAILING_STOP', 'RSI_14', 'SMA_CROSS', 'VOLUME_SPIKE']).required()`
- `condition_type`: `Yup.string().required('Condition type is required')`
- `target_price`: Conditional bounds based on `condition_metric`:
  - `RSI_14`: `1` to `99`
  - `TRAILING_STOP`: `0.1` to `90.0` (%)
  - `VOLUME_SPIKE`: `1.1` to `50.0` (multiplier)
  - `SMA_CROSS`: automatically defaults to `0` (crossover event)
  - `PRICE` / `PCT_CHANGE_24H`: `> 0`
- `notification_channel`: `Yup.string().oneOf(['IN_APP', 'EMAIL', 'TELEGRAM', 'DISCORD']).required()`
- **1-Click 200W SMA Integration**: Clicking **"🔔 Buy Alert at 200W SMA ($<price>)"** inside `CoinAnalysisModal.jsx` sets `editingAlertAtom` with `{ isPrefill: true, asset_id, condition_metric: 'PRICE', condition_type: 'BELOW', target_price: sma200w }`, smoothly scrolling to `AlertForm.jsx` and populating the fields via Formik's `enableReinitialize`.

---

## 5. Phased Implementation Steps

| Step | Phase Title | Key Deliverables & Files |
| :--- | :--- | :--- |
| **Step 1** | **Amend `AGENTS.md` & Save Implementation Plan** | • Update `/home/leekwan/code/cico/AGENTS.md` for `react_crypto_alerts` conventions.<br>• Save this plan to `crypto_alerts/docs/react_crypto_alerts_implementation_plan.md`. |
| **Step 2** | **Scaffold `react_crypto_alerts/server` & JSON REST API** | • Copy domain services (`services/*.js`), `config/`, `data/`, `sql/`, `middleware/`, `seed.js`, and `docs/openapi.json` into `react_crypto_alerts/server/`.<br>• Enhance `server/routes/alertRoutes.js` with JSON SPA endpoints (`/api/auth/login`, `/api/auth/register`, `/api/auth/logout`, `/api/auth/me`, `/api/dashboard`, `/api/alerts`, `/api/alerts/:id`, `/api/profile`, `/api/admin/reset`) while preserving existing routes so all 97 backend tests pass. |
| **Step 3** | **Scaffold `react_crypto_alerts/client` (React 19 + Vite)** | • Create `client/package.json`, `vite.config.js` (with `/api` proxy to `:3000` and Vitest config), `eslint.config.js`, `index.html`, `src/main.jsx`, and `src/index.css`.<br>• Install dependencies (`react`, `react-dom`, `wouter`, `jotai`, `axios`, `formik`, `yup`, `prop-types`, `bootstrap`, `bootstrap-icons`, `sweetalert2`, `apexcharts`, `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`). |
| **Step 4** | **Build API Client, Jotai Atoms & SSE Live Sync Hook** | • Implement `client/src/api/cryptoAlertsApi.js` (centralized Axios client).<br>• Implement `client/src/atoms/cryptoAlertsAtoms.js` (base & derived atoms).<br>• Implement `client/src/hooks/useRealtimeStream.js` (SSE `/api/stream` connection lifecycle, live price patching, toast alerts, and On/Off toggle persistence). |
| **Step 5** | **Build Core Components (Navbar, Theme, KPI Strip, Chart, Alerts)** | • Implement `Navbar.jsx`, `ThemeToggle.jsx`, and `KpiStrip.jsx` (with portfolio P/L badges and **🔍 Analyze** button).<br>• Implement `PriceChartPanel.jsx` (ApexCharts multi-timeframe `1H`/`4H`/`1D`/`1W` candlestick + volume bars + alert target annotations).<br>• Implement `AlertForm.jsx` (Formik + Yup) and `AlertsTable.jsx` (filtering, CSV/JSON export links, edit, toggle/re-arm, delete, audit trail). |
| **Step 6** | **Build Feature Modals (Deep Analysis, Watchlist, Notifications, PATs, Admin)** | • Implement `CoinAnalysisModal.jsx` (composite score gauge, 200W SMA Generational Value Buy banner, indicators table, PDF print link, JSON export, 1-click 200W SMA buy alert shortcut).<br>• Implement `WatchlistModal.jsx` (market catalog search, add/remove pair, pin/reorder, portfolio `holding_qty` & `avg_cost`).<br>• Implement `AlertAuditModal.jsx`, `NotificationPrefsModal.jsx`, `ApiTokensModal.jsx`, and `AdminSystemModal.jsx`. |
| **Step 7** | **Build Wouter Route Pages & `App.jsx`** | • Implement `DashboardPage.jsx`, `LoginPage.jsx`, `RegisterPage.jsx`, `ProfilePage.jsx`, `ReportPrintPage.jsx` (`@media print` PDF view), and `ApiDocsPage.jsx`.<br>• Wire routes in `App.jsx` using `<Switch>` and `<Route>`. |
| **Step 8** | **Verification, Linting, Unit Tests & Production Build** | • Write Vitest + Testing Library suites in `client/src/tests/*.test.jsx` (`KpiStrip.test.jsx`, `AlertForm.test.jsx`, `AlertsTable.test.jsx`, `CoinAnalysisModal.test.jsx`).<br>• Run `cd react_crypto_alerts/client && npm run lint && npm run test:run && npm run build`.<br>• Run `cd react_crypto_alerts/server && npm test`. |

---

## 6. Verification & Acceptance Criteria

1. **Coding Standards Compliance (`AGENTS.md`)**:
   - All React components use `.jsx` with `PascalCase` filenames, `export default function ComponentName({ ... })`, and `PropTypes` validation.
   - All shared state uses Jotai atoms with `*Atom` suffixes in `src/atoms/cryptoAlertsAtoms.js`.
   - All routing uses `wouter` (`<Switch>`, `<Route>`, `<Link>`, `useLocation`).
   - All multi-field forms use `formik` + `yup` validation schemas.
   - All HTTP requests flow through `src/api/cryptoAlertsApi.js` (`axios.create({ baseURL: '/api', withCredentials: true })`).
2. **Feature Parity with `TECHNICAL_DOCUMENTATION.md`**:
   - Multi-exchange D1 & multi-timeframe (`1h`, `4h`, `1d`, `1w`) OHLCV candlestick chart with alert annotations.
   - Full alert CRUD across Price (`ABOVE`/`BELOW`), 24h % Change, Trailing Stop, RSI(14), SMA 50/200 Crossover, and Volume Spike.
   - Coin Deep Analysis & 200W SMA Generational Value Buy Option with 1-click buy alert pre-fill, JSON export, and printable PDF view (`/reports/:id/print`).
   - Real-Time SSE streaming (`/api/stream`) with interactive Live Sync On/Off toggle.
   - Personal Access Tokens (`cpat_...`), CSV/JSON exports, Watchlist portfolio P/L tracking, Notification preferences (AES-256-GCM encrypted targets + quiet hours), and RBAC Admin management.
3. **Automated Quality Gates**:
   - `cd react_crypto_alerts/client && npm run lint && npm run test:run && npm run build` passes with 0 errors.
   - `cd react_crypto_alerts/server && npm test` passes all backend unit and route integration tests.
