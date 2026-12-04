# Gunbot Quant `/strategy` — User Manual

Welcome to the **Gunbot Quant Strategy Manager** (`/strategy`). This manual explains how to create, organize, edit, import/export, and backtest individual trading strategy presets using both the **React Web UI** and the **`/api/strategy` REST API**.

---

## 1. Accessing the Strategy Manager

- **Web UI Routes:**
  - `/strategy` — Opens the Master-Detail Strategy Manager in **Create Mode** (`New Draft`).
  - `/strategy/:id` — Opens the Strategy Manager with strategy `#id` pre-loaded in **Edit Mode**.
- **Navigation:**
  - From **Backtest Lab** (`/backtest`), click **`⚙️ Strategy Editor`** in the top toolbar.
  - From **Strategy Manager** (`/strategy`), use **`🧪 Open Backtest Lab`** or **`← Back to Dashboard`** in the top-right header.

---

## 2. Using the Web UI (`/strategy`)

The interface uses a two-column Master-Detail layout:

### 2.1 Left Column — Saved Strategies List
1. **Search:** Type any part of a strategy name or Gunbot Quant code (e.g., `SUPERTREND`) in the search box. Click **`✕`** to clear the search.
2. **Filter Pills:**
   - **All** — Shows all saved presets.
   - **★ Default** — Shows only your active default fallback preset.
   - **15m–1h** — Shows intraday/scalping presets (`15m`, `1h`).
   - **4h–1w** — Shows swing/macro presets (`4h`, `1d`, `1w`).
3. **Sort Order:**
   - **Recently Modified** (default), **A → Z**, or **Strategy Code**.
4. **Inline Card Actions:**
   - **`⭐`** — Promotes the strategy to your **Default** preset via `PATCH /api/strategy/:id` (automatically unsets the previous default).
   - **`📋`** — Clones the strategy into a new `"(Copy)"` draft in Create Mode.
   - **`Edit`** — Loads the strategy into the right-hand editor (`/strategy/:id`).
   - **`Delete`** — Opens a delete confirmation dialog (shows an extra **⚠️ Default Strategy Warning** if deleting your active default preset).

### 2.2 Right Column — Single-Strategy Editor
The header displays a live status pill:
- **`New Draft`** (blue) — Creating a new strategy.
- **`Saved`** (green) — Editing an existing strategy with no pending changes.
- **`Unsaved Changes`** (amber) — You have modified fields that have not been saved yet.

#### Fields & Controls
1. **Strategy Name** *(required, 3–100 characters)*: Live character counter (`0 / 100`) tracks length.
2. **Gunbot Quant Strategy Code**: Select from all **40 Gunbot Quant strategies** grouped by category (Core Grid & Composable Paths, Momentum & Trend Scalpers, Breakout & Channel Systems, Pattern & Signal Frameworks).
3. **Timeframe**: Choose `15m`, `1h`, `4h`, `1d`, or `1w`.
4. **Strategy Parameters (`Auto-validated`)**: Parameter inputs update dynamically based on the selected strategy code (e.g., `grid_step_pct`, `atr_period`, `bb_stddev`, or `entry_rule` / `exit_rule` for `CUSTOM_RULE_DSL`).
5. **⭐ Set as Default Strategy Preset**: Marks this preset as your account default.

#### Action Footer
- **In Create Mode (`/strategy`):**
  - **`➕ Create Strategy`** — Saves the new preset (`POST /api/strategy`).
  - **`🧪 Test in Backtest Lab`** — Sends the current configuration directly to `/backtest` without leaving unsaved work behind.
  - **`📥 Export Gunbot JSON`** — Downloads a `gunbot_<strategy_code>.json` configuration file.
  - **`Clear Form`** — Resets all draft inputs.
- **In Edit Mode (`/strategy/:id`):**
  - **`💾 Update Strategy`** — Disabled until you make a change (`dirty`); commits a full update (`PUT /api/strategy/:id`).
  - **`Save as New Copy`** — Saves your current edits as a brand-new `"(Copy)"` preset (`POST /api/strategy`) without overwriting the original.
  - **`🧪 Test in Backtest Lab`** / **`📥 Export Gunbot JSON`** — Same as Create Mode.
  - **`🗑️ Delete Preset`** — Deletes the currently loaded strategy after confirmation.

### 2.3 Importing Gunbot JSON
Click **`📥 Import JSON`** in the Saved Strategies header to upload either:
- An exported `gunbot_<strategy_code>.json` file (containing `pairs.<exchange>.<pair>.strategy` and `override`), or
- A direct preset JSON object (`{ "name", "strategy_code", "timeframe", "params" }`).

The imported preset opens as a **New Draft** so you can review the parameters before clicking **`➕ Create Strategy`**.

### 2.4 Unsaved Changes Guard
If you have **`Unsaved Changes`** and click **`➕ New Strategy`**, **`Edit`**, or **`📋 Duplicate`**, a 3-option safeguard prompt asks whether to:
- **Save & Switch** — Saves your edits first, then switches.
- **Discard Changes** — Discards unsaved edits and switches.
- **Stay & Keep Editing** — Cancels navigation and keeps you in the editor.

---

## 3. Using the REST API (`/api/strategy`)

All `/api/strategy` endpoints require authentication via either:
- **Session Cookie** (`jwt_token`), or
- **Personal Access Token (PAT)** (`Authorization: Bearer cpat_...`).

Interactive OpenAPI 3.0 documentation is also available in the app at **`/api-docs`** (under the **Strategies** tag) and `/api/openapi.json`.

### 3.1 Endpoints Summary

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/strategy` | List all strategies owned by the authenticated user. Supports `?strategy_code=`, `?timeframe=`, and `?search=`. |
| `GET` | `/api/strategy/:id` | Fetch a single strategy by ID (`404` if not found or owned by another user). |
| `POST` | `/api/strategy` | Create a new strategy (`201 Created`). Handles `is_default` atomically. |
| `PUT` | `/api/strategy/:id` | Full replacement update of a strategy (`200 OK`). |
| `PATCH` | `/api/strategy/:id` | Partial update; merges incoming `params` with existing `params_json`. |
| `DELETE` | `/api/strategy/:id` | Delete a single strategy (`200 OK`). |

### 3.2 `curl` Examples

**List Strategies (with optional filters):**
```bash
curl -s -H "Authorization: Bearer cpat_your_token" \
  "http://localhost:3000/api/strategy?timeframe=1d&search=SuperTrend"
```

**Create a Strategy (`POST /api/strategy`):**
```bash
curl -s -X POST "http://localhost:3000/api/strategy" \
  -H "Authorization: Bearer cpat_your_token" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "BTC SuperTrend 1D Conservative",
    "strategy_code": "SUPERTREND_150_EMA",
    "timeframe": "1d",
    "is_default": true,
    "params": {
      "atr_period": 10,
      "atr_multiplier": 3.0,
      "ema_filter_period": 150
    }
  }'
```

**Set as Default or Tweak a Single Parameter (`PATCH /api/strategy/:id`):**
```bash
curl -s -X PATCH "http://localhost:3000/api/strategy/1" \
  -H "Authorization: Bearer cpat_your_token" \
  -H "Content-Type: application/json" \
  -d '{
    "is_default": true,
    "params": { "atr_multiplier": 2.5 }
  }'
```

**Delete a Strategy (`DELETE /api/strategy/:id`):**
```bash
curl -s -X DELETE "http://localhost:3000/api/strategy/1" \
  -H "Authorization: Bearer cpat_your_token"
```

---

## 4. Validation Rules & `CUSTOM_RULE_DSL`

- **`name`**: Trimmed string, **3–100 characters**.
- **`strategy_code`**: Must match one of the 40 codes in `STRATEGIES_CATALOG` (see `/api/strategies/catalog`).
- **`timeframe`**: Must be one of `15m`, `1h`, `4h`, `1d`, `1w`.
- **`CUSTOM_RULE_DSL` Rules (`entry_rule` / `exit_rule`)**:
  - Maximum **255 characters**.
  - Only safe expression tokens (`[a-zA-Z0-9_.\s<>=&|!-]+`) are permitted; arbitrary JavaScript or `eval` syntax is rejected with `400 Bad Request`.
  - Example:
    - `entry_rule`: `rsi < 40 && close > bb_lower`
    - `exit_rule`: `rsi > 68 || close > bb_upper`
