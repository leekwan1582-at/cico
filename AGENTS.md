# Crypto Daily Alerts & Market Intelligence (`react_crypto_alerts`) – Agent & Coding Standards (`AGENTS.md`)

This document defines the JavaScript, React 19, and Express 5 coding standards for the **React Crypto Daily Alerts & Market Intelligence Platform (`react_crypto_alerts`)**, derived from the system's technical architecture (`crypto_alerts/docs/TECHNICAL_DOCUMENTATION.md`) and course reference conventions (`docs/ecom_shop_froont_end/` and `docs/flash_card/`).

---

## 1. Repository & Stack Overview

- **Project Root (`react_crypto_alerts/`)**:
  - **Frontend (`react_crypto_alerts/client/`)**: React 19 + Vite, `wouter` (routing), `jotai` (atomic state), `axios` (HTTP client with `withCredentials: true`), `formik` + `yup` (forms & validation), `prop-types`, Bootstrap 5.3 + Bootstrap Icons (Dark / Light / Auto adaptive theme), `sweetalert2` (confirmations, PAT modals, & deep analysis modals), `apexcharts` / `react-apexcharts` (multi-timeframe `1h`, `4h`, `1d`, `1w` candlestick & volume charts), native `EventSource` (Server-Sent Events real-time live sync), Vitest + `@testing-library/react`.
  - **Backend (`react_crypto_alerts/server/`)**: Node.js + Express 5 (CommonJS), `mysql2/promise` connection pool (MariaDB/MySQL compatible), `ccxt` (multi-exchange spot feeds: OKX Singapore, Binance Global, offline failover), `dotenv`, `cors`, native `crypto.scrypt` + HMAC-SHA256 JWT session cookies + SHA-256 Personal Access Tokens (`cpat_...`) + AES-256-GCM at-rest encryption, `node:test` suite.
  - **Database (`react_crypto_alerts/server/sql/`)**: MariaDB / MySQL (`crypto_alerts_db`, 11 normalized InnoDB tables defined in `schema.sql` and migrations `001`–`015`).

---

## 2. General JavaScript Style

- **Variables**: Use `const` by default; use `let` only when reassignment is required. Never use `var`.
- **Strings & Semicolons**: Prefer single quotes (`'`) for JS strings and double quotes (`"`) for JSX attributes; use consistent semicolons (or follow `client/eslint.config.js`).
- **Async/Await**: Prefer `async`/`await` with `try`/`catch` over raw `.then()` chains for readability.
- **Immutability**: Never mutate state arrays or objects directly; use spread syntax (`[...arr, item]`, `{ ...obj, key: val }`), `.map()`, or `.filter()`.
- **Environment Variables**:
  - Frontend: `import.meta.env.VITE_*` (never embed secrets in client code; proxy `/api` to backend via `vite.config.js`).
  - Backend: `process.env.*` loaded via `dotenv` (`server/.env`, never committed; template in `server/.env.example`).

---

## 3. Frontend Conventions (`react_crypto_alerts/client/src/`)

### 3.1 Folder & File Naming
- `api/` — Axios client & endpoint helpers (`cryptoAlertsApi.js`)
- `atoms/` — Jotai atoms & derived state (`cryptoAlertsAtoms.js`)
- `components/common/` — Shared UI (`Navbar.jsx`, `ThemeToggle.jsx`, `KpiStrip.jsx`, `LiveSyncBadge.jsx`)
- `components/charts/` — Market visualization (`PriceChartPanel.jsx`)
- `components/alerts/` — Alert management (`AlertForm.jsx`, `AlertsTable.jsx`, `AlertAuditModal.jsx`)
- `components/watchlist/` — Watchlist & portfolio (`WatchlistModal.jsx`, `PortfolioHoldingsModal.jsx`)
- `components/analysis/` — Deep analysis & 200W SMA (`CoinAnalysisModal.jsx`)
- `components/settings/` — User settings & automation (`NotificationPrefsModal.jsx`, `ApiTokensModal.jsx`, `AdminSystemModal.jsx`)
- `pages/` — Wouter route pages (`DashboardPage.jsx`, `LoginPage.jsx`, `RegisterPage.jsx`, `ProfilePage.jsx`, `ReportPrintPage.jsx`, `ApiDocsPage.jsx`)
- `hooks/` — Custom hooks (`useRealtimeStream.js` for `/api/stream` SSE subscription)
- `tests/` — Vitest + Testing Library suites (`*.test.jsx`)
- **Extensions**: Use `.jsx` for React components and `.js` for plain modules (API, atoms, utils). Use `PascalCase` for component filenames and `camelCase` for non-component files.

### 3.2 React Components & JSX
- **Component Declarations**: Prefer `export default function ComponentName({ prop1, prop2 })` (or named function + `export default`) with destructured props.
- **PropTypes**: Declare `ComponentName.propTypes = { ... }` using `prop-types` on reusable components.
- **JSX**:
  - Use `className` (never `class`) with Bootstrap 5.3 utility/grid classes and adaptive `data-bs-theme` attributes (`light`, `dark`).
  - Always provide a stable, unique `key` (e.g., `asset.id`, `alert.id`, `token.id`, `event.id`) when rendering lists with `.map()`—never use array index if items can be added/reordered/deleted.
  - Use conditional rendering (`condition && <El />` or ternary `cond ? <A /> : <B />`).

### 3.3 State Management (`jotai`)
- Keep shared state in `client/src/atoms/cryptoAlertsAtoms.js` using `atom(...)` (base atoms) and derived read-only atoms (`atom((get) => ...)`).
- Name atoms with a `*Atom` suffix:
  - Base atoms: `currentUserAtom`, `assetsAtom`, `exchangesAtom`, `alertsAtom`, `selectedAssetIdAtom`, `selectedTimeframeAtom`, `liveSyncEnabledAtom`, `sseStatusAtom`, `themeAtom`, `editingAlertAtom`, `filtersAtom`.
  - Derived atoms: `filteredAlertsAtom`, `portfolioSummaryAtom`, `kpiMetricsAtom`.
- Keep ephemeral UI state (form inputs, modal open flags, loading spinners) in component `useState`.

### 3.4 Routing (`wouter`)
- Define routes in `App.jsx` using `<Switch>`, `<Route path="...">`, and `<Link href="...">`:
  - `/` — `DashboardPage` (KPI Strip, Alert Form, ApexCharts Candlestick Panel, Watchlist & Alerts Table)
  - `/login` — `LoginPage`
  - `/register` — `RegisterPage`
  - `/profile` — `ProfilePage`
  - `/reports/:id/print` — `ReportPrintPage` (Print/PDF-optimized `@media print` view)
  - `/api-docs` — `ApiDocsPage` (Swagger UI / OpenAPI 3.0 explorer)
- Use `useLocation()` for programmatic navigation (e.g., redirecting unauthenticated users to `/login`).

### 3.5 Forms & Validation (`formik` + `yup`)
- Use `<Formik>`, `<Form>`, `<Field>`, and `<ErrorMessage>` for multi-field forms (`AlertForm.jsx`, `LoginPage.jsx`, `RegisterPage.jsx`, `ProfilePage.jsx`).
- Define a `Yup.object({ ... })` validation schema enforcing domain bounds:
  - Alert `target_price`: positive number (`> 0`), RSI bounds (`1–99` when `condition_metric === 'RSI_14'`), Trailing Stop drawdown (`0.1–90.0%`), Volume Spike multiplier (`1.1–50.0x`).
  - Portfolio holdings: `holding_qty >= 0`, `avg_cost >= 0`.
  - Asset symbol format: `/^[A-Z0-9]{2,10}\/[A-Z0-9]{2,10}$/` (e.g., `BTC/USDT`) and XSS-clean asset names.

### 3.6 Data Fetching (`axios`, `useEffect` & SSE Live Sync)
- Centralize API calls in `client/src/api/cryptoAlertsApi.js` using an `axios.create({ baseURL: '/api', withCredentials: true })` instance with an optional `Authorization: Bearer` interceptor.
- Fetch initial dashboard and chart data inside `useEffect(() => { ... }, [])` with an `async` inner function and `try`/`catch`.
- Subscribe to `GET /api/stream` via `useRealtimeStream.js` when `liveSyncEnabledAtom` is `true`, patching `assetsAtom`, `alertsAtom`, and firing toast notifications on `price_update`, `alert_triggered`, and `kpi_update` events.

---

## 4. Backend Conventions (`react_crypto_alerts/server/`)

- **Module System**: CommonJS (`require` / `module.exports`), matching `server/package.json`.
- **Layering**:
  - `routes/` — Express `Router()` (`alertRoutes.js`) exposing JSON REST API endpoints (`/api/*`) for the React SPA while preserving OpenAPI (`/api/openapi.json`), CSV/JSON exports (`/api/alerts.csv`, `/api/alerts.json`), and SSE streaming (`/api/stream`).
  - `middleware/` — `authMiddleware.js` supporting dual authentication (stateless HMAC-SHA256 `jwt_token` cookie + SHA-256 `cpat_...` Bearer PAT), RBAC (`requireRole`, `requireAdmin`), and token scopes (`requireScope`).
  - `services/` — Core domain engines (`priceService.js`, `indicatorService.js`, `sentimentService.js`, `analysisService.js`, `geminiService.js`, `notificationService.js`, `sseService.js`, `authService.js`, `tokenService.js`, `cryptoService.js`, `schedulerService.js`).
  - `config/` — `db.js` (`mysql2/promise` pool with parameterized `?` queries—never string-interpolate user input into SQL) and `chartConfig.js`.
  - `sql/` — Consolidated `schema.sql` and incremental migrations `001`–`015` (all foreign keys referencing `users.id` or `assets.id` must strictly use `INT UNSIGNED`).
- **Error Handling**: Pass errors to the central Express error middleware in `index.js` returning structured JSON `{ success: false, error: message }`. Validate inputs server-side even when the React client validates with Yup.

---

## 5. Testing & Verification

- Place frontend unit/component tests in `react_crypto_alerts/client/src/tests/*.test.jsx` using Vitest + `@testing-library/react`.
- Place backend unit and route integration tests in `react_crypto_alerts/server/test/*.test.js` using Node's native `node:test` runner.
- Before finishing any change to `react_crypto_alerts/client/`, run:
  ```bash
  cd react_crypto_alerts/client && npm run lint && npm run test:run && npm run build
  ```
- Before finishing any change to `react_crypto_alerts/server/`, run:
  ```bash
  cd react_crypto_alerts/server && npm test
  ```
