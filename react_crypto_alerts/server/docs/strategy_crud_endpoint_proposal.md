# `/strategy` Single-Resource Strategy CRUD Endpoint & UI Proposal

**Document Version**: 1.0  
**Target Stack**: Express 5 REST API (`react_crypto_alerts/server/`) + React 19 SPA (`react_crypto_alerts/client/`)  
**Database Table**: `trading_strategies` (`sql/016_add_strategies_and_backtests.sql`)

---

## 1. Executive Summary

While `/backtest` handles multi-strategy simulations, comparisons, and historical runs, traders need a dedicated, focused **`/strategy`** endpoint (both REST API `/api/strategy` and optional SPA route `/strategy`) to perform full **Create, Read, Update, and Delete (CRUD)** operations on a single Gunbot Quant (GQ) strategy configuration.

This proposal defines:
- A clean RESTful `/api/strategy` & `/api/strategy/:id` endpoint contract (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`)
- Input validation, IDOR protection, and PAT scope enforcement
- Database schema alignment (`trading_strategies`)
- React SPA `/strategy` single-strategy editor workflow
- OpenAPI 3.0 specification ready for `server/docs/openapi.json`

---

## 2. REST API Endpoint Contract (`/api/strategy`)

All endpoints require authentication (`requireAuth`) via either:
- HttpOnly `jwt_token` session cookie, **or**
- `Authorization: Bearer cpat_...` Personal Access Token (PAT).

| Method | Path | Scope | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/strategy` | `read:strategies` (or session) | List all strategies owned by the authenticated user (filterable by `strategy_code`, `timeframe`, `search`). |
| `GET` | `/api/strategy/:id` | `read:strategies` (or session) | Fetch a single strategy by `id` (strictly scoped to `user_id = req.user.id`). |
| `POST` | `/api/strategy` | `write:strategies` (or session) | Create and persist a new single strategy configuration. |
| `PUT` | `/api/strategy/:id` | `write:strategies` (or session) | Full update of an existing strategy (`name`, `strategy_code`, `timeframe`, `params`, `is_default`). |
| `PATCH` | `/api/strategy/:id` | `write:strategies` (or session) | Partial update (e.g., rename strategy, toggle `is_default`, or tweak one parameter). |
| `DELETE` | `/api/strategy/:id` | `write:strategies` (or session) | Delete a single strategy owned by the authenticated user. |

---

### 2.1 Detailed Request & Response Schemas

#### A. `GET /api/strategy/:id` — Read Single Strategy
- **Response (`200 OK`)**:
```json
{
  "success": true,
  "strategy": {
    "id": 12,
    "user_id": 1,
    "name": "BTC SuperTrend 1D Conservative",
    "strategy_code": "SUPERTREND_150_EMA",
    "timeframe": "1d",
    "params": {
      "atr_period": 10,
      "atr_multiplier": 3.0,
      "ema_filter_period": 150
    },
    "is_default": true,
    "created_at": "2026-11-29T10:30:00.000Z",
    "updated_at": "2026-11-29T10:35:00.000Z"
  }
}
```
- **Errors**: `400` (invalid ID), `404` (not found or not owned by user).

#### B. `POST /api/strategy` — Create Single Strategy
- **Request Body**:
```json
{
  "name": "ETH SpotGrid Range",
  "strategy_code": "SPOT_GRID_ADVANCED",
  "timeframe": "4h",
  "params": {
    "grid_step_pct": 1.8,
    "max_buy_count": 5,
    "dca_multiplier": 1.25
  },
  "is_default": false
}
```
- **Response (`201 Created`)**: Returns `{ "success": true, "strategy": { ... } }`.

#### C. `PUT /api/strategy/:id` — Update Single Strategy
- **Request Body**:
```json
{
  "name": "ETH SpotGrid Range v2",
  "strategy_code": "SPOT_GRID_ADVANCED",
  "timeframe": "1h",
  "params": {
    "grid_step_pct": 1.2,
    "max_buy_count": 6,
    "dca_multiplier": 1.3
  },
  "is_default": true
}
```
- **Behavior**:
  - If `is_default: true`, clear `is_default = FALSE` on the user's other strategies inside a transaction before setting `is_default = TRUE` on `:id`.
- **Response (`200 OK`)**: Returns `{ "success": true, "strategy": { ... } }`.

#### D. `PATCH /api/strategy/:id` — Partial Update
- **Request Body** (any subset of fields):
```json
{
  "name": "ETH SpotGrid (Paused)",
  "params": {
    "grid_step_pct": 2.5
  }
}
```
- **Behavior**: Merges incoming `params` with existing `params_json` rather than overwriting unrelated keys.

#### E. `DELETE /api/strategy/:id` — Delete Single Strategy
- **SQL**: `DELETE FROM trading_strategies WHERE id = ? AND user_id = ?`
- **Response (`200 OK`)**:
```json
{
  "success": true,
  "message": "Strategy #12 deleted successfully."
}
```

---

## 3. Validation, Security & Data Integrity Rules

1. **IDOR Ownership Guard**: Every `GET /:id`, `PUT /:id`, `PATCH /:id`, and `DELETE /:id` query MUST include `AND user_id = ?` (`req.user.id`).
2. **Strategy Code Whitelist**: Validate `strategy_code` against `backtestService.STRATEGIES_CATALOG` (all 40 supported Gunbot Quant strategy codes across `#01`–`#43`). Return `400 Bad Request` on unknown codes.
3. **Timeframe Whitelist**: Allow `15m`, `1h`, `4h`, `1d`, `1w`.
4. **Name Validation**: Trim whitespace, enforce `3 <= name.length <= 100`, and sanitize against HTML/script injection.
5. **Custom Rule DSL Guard (`CUSTOM_RULE_DSL`)**: When `strategy_code === 'CUSTOM_RULE_DSL'`, validate `params.entry_rule` and `params.exit_rule` contain only whitelisted tokens (`[a-zA-Z0-9_.\s<>=&|!-]+`) and are under `255` characters.

---

## 4. Database Schema Alignment (`trading_strategies`)

The `trading_strategies` table was introduced in `sql/016_add_strategies_and_backtests.sql`. To support full `PUT`/`PATCH` auditing and `15m` presets, add an optional incremental migration `sql/017_alter_trading_strategies_crud.sql`:

```sql
ALTER TABLE trading_strategies
  MODIFY COLUMN timeframe ENUM('15m', '1h', '4h', '1d', '1w') NOT NULL DEFAULT '1d',
  ADD COLUMN updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at;
```

---

## 5. Frontend SPA Integration (`/strategy` & `/strategy/:id`)

In `react_crypto_alerts/client/`:
1. **API Helpers (`src/api/cryptoAlertsApi.js`)**:
   - `fetchStrategyById(id)` -> `GET /api/strategy/${id}`
   - `createStrategy(payload)` -> `POST /api/strategy`
   - `updateStrategy(id, payload)` -> `PUT /api/strategy/${id}`
   - `patchStrategy(id, payload)` -> `PATCH /api/strategy/${id}`
   - `deleteStrategy(id)` -> `DELETE /api/strategy/${id}`
2. **UI Component (`src/pages/StrategyPage.jsx`)**:
   - Wouter routes `<Route path="/strategy" component={StrategyPage} />` and `<Route path="/strategy/:id" component={StrategyPage} />`.
   - Uses `<Formik>` + `<Yup>` for single-strategy creation & editing, `<optgroup>` selector for all 40 Gunbot Quant strategies, dynamic parameter inputs, **"Test in Backtest Lab"** button (navigates to `/backtest` with `activeBacktestConfigAtom` pre-filled), **"Export Gunbot JSON"**, and **"Delete Strategy"** with SweetAlert2 confirmation.

---

## 6. OpenAPI 3.0 Snippet (for `server/docs/openapi.json`)

```json
{
  "/api/strategy": {
    "get": {
      "summary": "List user trading strategies",
      "tags": ["Strategies"],
      "security": [{ "cookieAuth": [] }, { "bearerAuth": [] }],
      "responses": {
        "200": { "description": "Array of user strategies" }
      }
    },
    "post": {
      "summary": "Create a single trading strategy",
      "tags": ["Strategies"],
      "security": [{ "cookieAuth": [] }, { "bearerAuth": [] }],
      "responses": {
        "201": { "description": "Created strategy object" },
        "400": { "description": "Validation error" }
      }
    }
  },
  "/api/strategy/{id}": {
    "get": {
      "summary": "Get a single trading strategy by ID",
      "tags": ["Strategies"],
      "parameters": [
        { "name": "id", "in": "path", "required": true, "schema": { "type": "integer" } }
      ],
      "responses": {
        "200": { "description": "Strategy details" },
        "404": { "description": "Strategy not found" }
      }
    },
    "put": {
      "summary": "Update a single trading strategy",
      "tags": ["Strategies"],
      "parameters": [
        { "name": "id", "in": "path", "required": true, "schema": { "type": "integer" } }
      ],
      "responses": {
        "200": { "description": "Updated strategy object" }
      }
    },
    "patch": {
      "summary": "Partially update a single trading strategy",
      "tags": ["Strategies"],
      "parameters": [
        { "name": "id", "in": "path", "required": true, "schema": { "type": "integer" } }
      ],
      "responses": {
        "200": { "description": "Updated strategy object" }
      }
    },
    "delete": {
      "summary": "Delete a single trading strategy",
      "tags": ["Strategies"],
      "parameters": [
        { "name": "id", "in": "path", "required": true, "schema": { "type": "integer" } }
      ],
      "responses": {
        "200": { "description": "Strategy deleted" }
      }
    }
  }
}
```

---

## 7. Copy-Ready Text Prompt for `/strategy` Implementation

Use the following self-contained prompt to scaffold and implement the full-stack `/strategy` single-resource CRUD feature in `react_crypto_alerts`:

```markdown
### Prompt: Implement the `/strategy` Single-Resource CRUD API & React SPA Page for `react_crypto_alerts`

You are implementing the **`/strategy` Single-Resource Strategy CRUD** feature for `react_crypto_alerts` (`server/` + `client/`) on branch `feat/strategy-crud-endpoint`, strictly following `AGENTS.md` and `server/docs/strategy_crud_endpoint_proposal.md`.

#### 1. Database Migration (`react_crypto_alerts/server/sql/`)
- Create `sql/017_alter_trading_strategies_crud.sql` and update `sql/schema.sql` so `trading_strategies.timeframe` supports `ENUM('15m', '1h', '4h', '1d', '1w')` and includes `updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`.

#### 2. Backend Service & REST API (`react_crypto_alerts/server/`)
- Add `strategyService.js` (or helper methods in `backtestService.js`) to validate:
  - `name` (trimmed string, 3–100 chars)
  - `strategy_code` (must exist in `backtestService.STRATEGIES_CATALOG` — 40 Gunbot Quant codes)
  - `timeframe` (`15m` | `1h` | `4h` | `1d` | `1w`)
  - `CUSTOM_RULE_DSL` sanitization (`entry_rule` / `exit_rule` <= 255 chars, whitelisted tokens `[a-zA-Z0-9_.\s<>=&|!-]+`)
- Mount REST endpoints in `routes/alertRoutes.js` protected by `requireAuth` and IDOR ownership (`AND user_id = ?`):
  - `GET /api/strategy` (list with optional `strategy_code`, `timeframe`, `search` filters)
  - `GET /api/strategy/:id` (read single strategy)
  - `POST /api/strategy` (create single strategy, handling `is_default` atomically)
  - `PUT /api/strategy/:id` (full update)
  - `PATCH /api/strategy/:id` (partial update, merging incoming `params` with existing `params_json`)
  - `DELETE /api/strategy/:id` (delete single strategy)
- Add unit & route integration tests in `server/test/strategy_crud.test.js` (`node:test`).

#### 3. Frontend API, State & UI (`react_crypto_alerts/client/`)
- Add `fetchStrategyById`, `createStrategy`, `updateStrategy`, `patchStrategy`, `deleteStrategy` in `src/api/cryptoAlertsApi.js`.
- Create `src/pages/StrategyPage.jsx`:
  - Wouter routes `<Route path="/strategy" component={StrategyPage} />` and `<Route path="/strategy/:id" component={StrategyPage} />` in `App.jsx`.
  - Add `⚙️ Strategies` / `Strategy Editor` link from `BacktestPage.jsx` (and `Navbar.jsx` if desired).
  - Left column: Saved Strategies List (`savedStrategiesAtom`) with search/filter, `is_default` badge, Edit, Duplicate, and Delete (with SweetAlert2 confirmation).
  - Right column: `<Formik>` + `<Yup>` Single-Strategy Editor supporting all 40 Gunbot Quant `<optgroup>` strategies, dynamic parameter fields (including `CUSTOM_RULE_DSL` text rules), **"⭐ Set as Default"** switch, **"🧪 Test in Backtest Lab"** (sets `activeBacktestConfigAtom` and navigates to `/backtest`), and **"📥 Export Gunbot JSON"**.
- Add component tests in `client/src/tests/StrategyPage.test.jsx` (Vitest + `@testing-library/react`).

#### 4. OpenAPI 3.0 & Verification
- Add `/api/strategy` and `/api/strategy/{id}` paths to `server/docs/openapi.json`.
- Verify `cd react_crypto_alerts/server && npm test` and `cd react_crypto_alerts/client && npm run lint && npm run test:run && npm run build`.
```

---

## 8. Phased Implementation Plan

### Phase 1: Database Migration, Validation Layer & `/api/strategy` Backend CRUD
1. **Migration (`sql/017_alter_trading_strategies_crud.sql` & `sql/schema.sql`)**:
   - Extend `trading_strategies.timeframe` to include `'15m'` and add `updated_at`.
2. **Validation & Persistence (`routes/alertRoutes.js`)**:
   - Implement `GET /api/strategy`, `GET /api/strategy/:id`, `POST /api/strategy`, `PUT /api/strategy/:id`, `PATCH /api/strategy/:id`, and `DELETE /api/strategy/:id`.
   - Enforce `requireAuth`, IDOR ownership (`WHERE id = ? AND user_id = ?`), `STRATEGIES_CATALOG` code validation, `CUSTOM_RULE_DSL` token sanitization, and atomic `is_default` switching.
3. **Backend Tests (`server/test/strategy_crud.test.js`)**:
   - Test all 6 HTTP methods, validation rejections (`400`), IDOR isolation (`404` when accessing another user's strategy), and `PATCH` parameter merging.

### Phase 2: React SPA `/strategy` & `/strategy/:id` Single-Strategy CRUD UI
1. **API Helpers (`client/src/api/cryptoAlertsApi.js`)**:
   - Add `fetchStrategies`, `fetchStrategyById`, `createStrategy`, `updateStrategy`, `patchStrategy`, and `deleteStrategy`.
2. **Single-Strategy Editor Page (`client/src/pages/StrategyPage.jsx`)**:
   - Build split-view layout: Saved Strategies List (with Search, Default badge, Edit/Delete) + Formik/Yup Single-Strategy Form (all 40 Gunbot Quant strategies, dynamic parameter inputs, `CUSTOM_RULE_DSL` rule editor).
   - Add 1-click handoffs: **"🧪 Test in Backtest Lab"** (`setActiveBacktestConfig` -> `/backtest`) and **"📥 Export Gunbot JSON"**.
3. **Routing & Navigation (`App.jsx`, `BacktestPage.jsx`)**:
   - Register `/strategy` and `/strategy/:id` routes in `App.jsx` and link from `BacktestPage.jsx`.
4. **Frontend Tests (`client/src/tests/StrategyPage.test.jsx`)**:
   - Test creating, editing (`PUT`), setting default (`PATCH`), deleting (`DELETE`), and launching a strategy in `/backtest`.

### Phase 3: OpenAPI 3.0 Documentation & End-to-End Verification
1. **OpenAPI Spec (`server/docs/openapi.json`)**:
   - Document `/api/strategy` and `/api/strategy/{id}` under the `Strategies` tag so `/api-docs` reflects the full CRUD surface.
2. **Final Verification**:
   - Run `cd react_crypto_alerts/server && npm test`
   - Run `cd react_crypto_alerts/client && npm run lint && npm run test:run && npm run build`

