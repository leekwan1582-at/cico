# Technical Documentation: Crypto Daily Alerts & Market Intelligence Platform (`crypto_alerts`)

---

## 1. Architecture Overview

The **Crypto Daily Alerts & Market Intelligence Platform (`crypto_alerts`)** is a full-stack Node.js/Express 5, MariaDB/MySQL, and Bootstrap 5.3 web application built for cryptocurrency traders, portfolio managers, and automated trading workflows. It unifies multi-exchange spot price synchronization, multi-timeframe candlestick charting, technical indicator & risk-management alerts, multi-channel notification delivery, real-time Server-Sent Events (SSE), scoped Personal Access Tokens (PAT), and a 200-Week Simple Moving Average (200W SMA) Coin Deep Analysis engine.

### 1.1 High-Level System Topology

```mermaid
flowchart TD
    subgraph Clients["Client Layer (Browser & API Consumers)"]
        UI["SSR Dashboard (EJS + Bootstrap 5.3)\nDark / Light / Auto Theme"]
        Charts["ApexCharts Multi-Timeframe\nCandlestick & Volume UI (chart.js)"]
        SSEClient["Real-Time Live Sync\nEventSource Client (realtime.js)"]
        Bots["External Trading Bots & Scripts\n(Bearer PAT cpat_... / CSV / JSON)"]
    end

    subgraph ExpressApp["Express 5 Application Layer (index.js)"]
        AuthMW["Auth & RBAC Middleware (authMiddleware.js)\nJWT Cookie | Bearer PAT | Scopes | Roles"]
        Router["Alert & Market Router (alertRoutes.js)\nWeb SSR + REST API + OpenAPI 3.0"]
    end

    subgraph ServiceLayer["Core Domain Services (services/)"]
        PriceSvc["Price & OHLCV Engine\n(priceService.js)"]
        IndSvc["Technical Indicator Math Engine\n(indicatorService.js)"]
        SentSvc["Fear & Greed + Candle Pattern\nSentiment Engine (sentimentService.js)"]
        AnalSvc["Coin Deep Analysis & 200W SMA\nScoring Engine (analysisService.js)"]
        GemSvc["AI Executive Commentary\n(geminiService.js)"]
        NotifSvc["Multi-Channel Notification & Retry\nEngine (notificationService.js)"]
        SSESvc["SSE Broadcast Hub\n(sseService.js)"]
        AuthSvc["Scrypt & HS256 JWT Service\n(authService.js)"]
        TokenSvc["Personal Access Token Service\n(tokenService.js)"]
        CryptoSvc["AES-256-GCM Encryption\n(cryptoService.js)"]
        SchedSvc["Background Interval Scheduler\n(schedulerService.js)"]
    end

    subgraph External["External Integrations & Failover"]
        CCXT["Spot Exchanges via CCXT\n(OKX Singapore, Binance Global)"]
        FnG["Alternative.me Fear & Greed API"]
        Gemini["Google Gemini API (Optional)"]
        Channels["Telegram Bot API | Discord Webhook | SMTP Email"]
        Fallback["Offline Snapshots\n(fallback_d1.json, market_catalog.json)"]
    end

    subgraph Storage["Persistence Layer (MariaDB / MySQL)"]
        DB[("crypto_alerts_db\n(11 Normalized Tables)")]
    end

    UI --> AuthMW
    Charts --> AuthMW
    SSEClient --> AuthMW
    Bots --> AuthMW
    AuthMW --> Router

    Router --> PriceSvc
    Router --> AnalSvc
    Router --> NotifSvc
    Router --> SSESvc
    Router --> AuthSvc
    Router --> TokenSvc
    Router --> CryptoSvc

    SchedSvc --> PriceSvc
    SchedSvc --> NotifSvc

    PriceSvc --> CCXT
    PriceSvc --> Fallback
    PriceSvc --> IndSvc
    PriceSvc --> NotifSvc
    PriceSvc --> SSESvc

    AnalSvc --> IndSvc
    AnalSvc --> SentSvc
    AnalSvc --> GemSvc

    SentSvc --> FnG
    GemSvc --> Gemini
    NotifSvc --> CryptoSvc
    NotifSvc --> Channels

    PriceSvc --> DB
    AnalSvc --> DB
    NotifSvc --> DB
    TokenSvc --> DB
    Router --> DB
```

### 1.2 Architectural Pillars
1. **Layered MVC + Service-Oriented Design**:
   - **Presentation Layer**: Server-side rendered (SSR) EJS views (`views/`) paired with vanilla ES6 client controllers (`public/js/chart.js`, `public/js/realtime.js`) and Bootstrap 5.3 adaptive theming.
   - **Routing & Security Layer**: A unified Express router (`routes/alertRoutes.js`) guarded by `middleware/authMiddleware.js`, enforcing stateless JWT session cookies, scoped Bearer Personal Access Tokens (`cpat_...`), Role-Based Access Control (`ADMIN` vs. `TRADER`), and open-redirect sanitization.
   - **Domain Service Layer**: Encapsulated business logic across 11 specialized service modules (`services/`).
   - **Persistence Layer**: MariaDB/MySQL connection pool (`config/db.js`) managing 11 normalized InnoDB tables with strict foreign key cascades and composite unique indexes.
2. **Air-Gapped & Offline Resilience**:
   - Every external network dependency features deterministic offline failover. If CCXT exchanges are unreachable or rate-limited, `priceService.js` transparently falls back to `data/fallback_d1.json` and `generateFallbackCandles()`. If `api.alternative.me` is unreachable, `sentimentService.js` serves a cached/default Fear & Greed snapshot. If `GEMINI_API_KEY` is unconfigured, `geminiService.js` synthesizes a rule-based institutional commentary string.
3. **Defense-in-Depth Security**:
   - Passwords are hashed using native `crypto.scrypt` with 16-byte random salts and verified via constant-time `crypto.timingSafeEqual`.
   - Personal Access Tokens (`cpat_<48_hex_chars>`) are displayed once at creation and stored exclusively as SHA-256 digests (`token_hash`).
   - Sensitive notification endpoints (Telegram Chat IDs, Discord Webhook URLs) are encrypted at rest in MariaDB using **AES-256-GCM** (`cryptoService.js`) with unique 12-byte IVs and 16-byte authentication tags.

---

## 2. Project Structure

```text
crypto_alerts/
├── .env.example                                  # Environment variable template (DB, JWT, AES-256-GCM key, SMTP, Telegram, Gemini)
├── index.js                                      # Express 5 application entrypoint, middleware pipeline, error handlers, scheduler bootstrap
├── package.json                                  # Project metadata, dependencies (ccxt, express, ejs, mysql2, dotenv), and npm scripts
├── seed.js                                       # Idempotent database seeder (users, exchanges, assets, alerts, 250d & 208w OHLCV candles)
├── config/
│   ├── chartConfig.js                            # Multi-timeframe normalization ('1h', '4h', '1d', '1w'), lookback windows, and chart defaults
│   └── db.js                                     # MariaDB/MySQL mysql2/promise connection pool configuration
├── data/
│   ├── fallback_d1.json                          # Offline D1 close price snapshot for air-gapped/failover operation
│   └── market_catalog.json                       # Curated catalog of verified cryptocurrency trading pairs
├── docs/
│   ├── TECHNICAL_DOCUMENTATION.md                # Complete technical architecture & developer documentation (this file)
│   ├── logical_schema_diagram.md                 # 11-table relational database specification & Mermaid ER diagram
│   ├── openapi.json                              # OpenAPI 3.0.3 REST API specification served at /api/openapi.json
│   ├── coin_deep_analysis_implementation_plan.md # Architecture specification for Coin Deep Analysis & 200W SMA engine
│   ├── data_export_and_rest_api_implementation_plan.md
│   └── sse_realtime_implementation_plan.md
├── middleware/
│   └── authMiddleware.js                         # Dual auth (JWT cookie + Bearer PAT), RBAC (requireRole/requireAdmin), scopes (requireScope)
├── public/
│   ├── css/
│   │   └── style.css                             # Custom dashboard styles, dark/light theme overrides, KPI ticker pulse animations
│   └── js/
│       ├── chart.js                              # Client-side ApexCharts candlestick & volume controller, timeframe switcher, alert annotations
│       └── realtime.js                           # Client-side SSE EventSource manager, live DOM price patching, toast alerts, On/Off sync toggle
├── routes/
│   └── alertRoutes.js                            # Express router: Auth, Dashboard SSR, Alert CRUD, Watchlist/Portfolio, Chart API, SSE, PATs, Exports, Analysis
├── services/
│   ├── analysisService.js                        # Orchestrates coin deep analysis, 200W SMA buy option, composite scoring (0-100), and DB persistence
│   ├── authService.js                            # crypto.scrypt password hashing, timingSafeEqual verification, HMAC-SHA256 JWT generation & decoding
│   ├── cryptoService.js                          # AES-256-GCM authenticated encryption/decryption and privacy masking for notification targets
│   ├── geminiService.js                          # Optional Google Gemini LLM integration for executive market commentary with deterministic fallback
│   ├── indicatorService.js                       # Mathematical engine: RSI(14), SMA, EMA, MACD(12,26,9), Bollinger Bands(20,2), ATR(14), 200W SMA, Volume Spikes
│   ├── notificationService.js                    # Multi-channel dispatcher (In-App, Email, Telegram, Discord), quiet hours suppression, exponential backoff retries
│   ├── priceService.js                           # CCXT multi-exchange price & OHLCV fetcher, market cache, fallback generator, alert trigger evaluator
│   ├── schedulerService.js                       # Background interval daemon for automated price refreshes and notification retry processing
│   ├── sentimentService.js                       # Alternative.me Crypto Fear & Greed Index fetcher (6h cache + offline fallback) & candlestick pattern detector
│   ├── sseService.js                             # Server-Sent Events client registry, 25s heartbeat keep-alive, and real-time event broadcaster
│   └── tokenService.js                           # Personal Access Token (cpat_...) generator, SHA-256 hashing, scope validation, and revocation
├── sql/
│   ├── schema.sql                                # Consolidated 11-table master DDL schema
│   ├── 001_add_asset_ohlcv_table.sql             # Migration 001: Historical OHLCV table
│   ├── 002_add_notifications_to_price_alerts.sql # Migration 002: Notification channels & recipient targets
│   ├── 003_add_advanced_alert_conditions.sql     # Migration 003: 24h % change, trailing stop peak_price, condition_metric
│   ├── 004_add_user_authentication.sql           # Migration 004: Password hash & salt columns
│   ├── 005_add_user_roles.sql                    # Migration 005: Role column
│   ├── 006_add_user_watchlist_table.sql          # Migration 006: Per-user watchlist curation
│   ├── 007_remove_ddl_password_defaults.sql      # Migration 007: Enforce explicit credential provisioning
│   ├── 008_role_enum_rbac.sql                    # Migration 008: Strict ENUM('ADMIN', 'TRADER') RBAC
│   ├── 009_alert_events_audit_trail.sql          # Migration 009: alert_events lifecycle audit table
│   ├── 010_notification_reliability_layer.sql    # Migration 010: user_notification_preferences & notification_log retry queue
│   ├── 011_user_watchlist_portfolio.sql          # Migration 011: Portfolio holding_qty, avg_cost, sort_order, is_pinned
│   ├── 012_add_technical_indicator_alerts.sql    # Migration 012: Volume column & RSI/SMA/Volume indicator alert metrics
│   ├── 013_add_multi_timeframe_candles.sql       # Migration 013: Multi-timeframe ('1h', '4h', '1d', '1w') composite key
│   ├── 014_add_api_tokens.sql                    # Migration 014: Scoped personal access tokens (api_tokens)
│   └── 015_add_asset_analysis_reports.sql        # Migration 015: Coin deep analysis reports (asset_analysis_reports)
├── test/
│   ├── auth.test.js                              # Unit tests for scrypt hashing, JWT signing/tampering, open redirect sanitization, and RBAC middleware
│   ├── integration.test.js                       # Integration tests for DB pool and priceService.refreshAllPrices() workflow
│   ├── notification.test.js                      # Unit tests for multi-channel formatting, quiet hours, and retry backoff
│   ├── real_db.test.js                           # Live database verification tests
│   ├── routes.test.js                            # End-to-end HTTP route tests across all web & REST API endpoints with mocked DB pool
│   └── unit.test.js                              # Unit tests for schema integrity, indicators, sentiment, PATs, SSE, and analysis scoring
└── views/
    ├── index.ejs                                 # Main split-view dashboard (KPI strip, alert form, ApexCharts panel, watchlist/alerts table, modals)
    ├── login.ejs                                 # Login page
    ├── register.ejs                              # Trader registration page
    ├── report_print.ejs                          # Print/PDF-optimized (@media print) Coin Deep Analysis report template
    ├── swagger.ejs                               # Embedded Swagger UI interactive API documentation explorer
    └── partials/
        ├── kpi_strip.ejs                         # Top ticker cards with 24h change, portfolio P/L, and 🔍 Analyze trigger button
        ├── navbar.ejs                            # Navigation bar with Live Sync toggle, Refresh D1, API Tokens, Swagger Docs, and Admin tools
        ├── price_chart.ejs                       # Interactive ApexCharts container with pair selector and timeframe buttons (1H, 4H, 1D, 1W)
        └── theme_toggle.ejs                      # Dark / Light / Auto theme switcher
```

---

## 3. Setup for Development

### 3.1 Prerequisites
- **Node.js**: `v20.x` or `v22.x` LTS (supports native `fetch`, `node:test`, and `crypto.scrypt`).
- **Database**: **MariaDB 10.6+** or **MySQL 8.0+** running locally or accessible via TCP.

### 3.2 Step-by-Step Installation

#### Step 1: Install Node Dependencies
```bash
cd /home/leekwan/code/cico/crypto_alerts
npm install
```

#### Step 2: Configure Environment Variables
Copy `.env.example` to `.env` and populate your configuration:
```bash
cp .env.example .env
```

Key variables in `.env`:
```dotenv
# Server & Scheduler
PORT=3000
REFRESH_INTERVAL_MS=300000          # Background price refresh interval (default: 5 mins; 0 to disable)

# MariaDB / MySQL Connection Pool
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_db_password
DB_NAME=crypto_alerts_db

# Authentication & Encryption Secrets
JWT_SECRET=replace_with_64_char_random_hex_secret
JWT_EXPIRES_IN_HOURS=24
ENCRYPTION_KEY=replace_with_32_byte_64_hex_char_key_for_aes_256_gcm

# Optional Notification & AI Integrations
TELEGRAM_BOT_TOKEN=                 # Optional: Telegram Bot token (simulated in console if blank)
SMTP_HOST=                          # Optional: SMTP server for email alerts
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
GEMINI_API_KEY=                     # Optional: Google Gemini API key for AI market commentary
GEMINI_MODEL=gemini-2.5-flash
```

#### Step 3: Create Database & Apply Schema
Log into MariaDB/MySQL and execute the master schema file `sql/schema.sql` (which creates all 11 tables):
```sql
CREATE DATABASE IF NOT EXISTS crypto_alerts_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE crypto_alerts_db;
SOURCE /home/leekwan/code/cico/crypto_alerts/sql/schema.sql;
```
*(Alternatively, if upgrading an existing database incrementally, apply `sql/001_*.sql` through `sql/015_*.sql` in numerical order).*

#### Step 4: Seed Baseline Data & Multi-Year OHLCV History
Run the database seeder to populate default users (`leekwan` as `ADMIN`, `trader_sg` as `TRADER`), exchanges (`okx`, `binance`, `local_mock`), core assets (`BTC/USDT`, `ETH/USDT`, `SOL/USDT`), sample alerts, **250 daily candles (`1d`)**, and **208 Monday-aligned weekly candles (`1w`)**:
```bash
npm run seed
```
> **Default Seeded Accounts**:
> - **Admin**: Username `leekwan` | Password `Password123!` (or `SEED_DEFAULT_PASSWORD` from `.env`)
> - **Trader**: Username `trader_sg` | Password `Password123!`

#### Step 5: Start the Development Server
```bash
# Development mode with automatic file watching (nodemon)
npm run dev

# Or standard production start
npm start
```
- **Web Dashboard**: `http://localhost:3000`
- **Interactive OpenAPI / Swagger UI**: `http://localhost:3000/api/docs`
- **Health Check Endpoint**: `http://localhost:3000/api/health`

---

## 4. Key Modules & Functions

### 4.1 Market Price & Alert Evaluation Engine (`services/priceService.js`)

#### `refreshAllPrices()`
- **What it does**: Synchronizes D1 close prices and multi-timeframe OHLCV candles (`1d`, `4h`, `1h`, `1w`) across active exchanges, updates asset 24h returns, advances trailing-stop peak watermarks, evaluates all untriggered alerts, records lifecycle events, triggers multi-channel notifications, and broadcasts real-time SSE packets.
- **Inputs**: None (queries active exchanges, assets, and untriggered alerts directly from MariaDB).
- **Outputs**: `Promise<{ sourceUsed: string, updatedAssets: Array<object>, triggeredCount: number, notificationsDispatched: number }>`
- **Important Logic & Algorithms**:
  1. **Exchange Priority & Offline Failover**: Iterates active exchanges ordered by `priority_order ASC`. Queries `fetchOHLCVFromExchange(ccxtId, symbol, days, timeframe)`. If live network calls fail, falls back to `loadFallbackPrices()` (`data/fallback_d1.json`) and generates synthetic candles via `generateFallbackCandles()` aligned to **Monday 00:00:00 UTC** for weekly bars.
  2. **Trailing Stop High-Watermark Update**: Before evaluating triggers, updates `peak_price = GREATEST(COALESCE(peak_price, reference_baseline, current_price), current_price)` for all active `TRAILING_STOP` alerts.
  3. **One-Way Trigger State Machine (Fix C1 & C3)**: Evaluates alerts against exchange-specific close prices (`COALESCE(ex_close.close_price, a.last_d1_close)`) and transitions `is_triggered` strictly from `FALSE -> TRUE` across:
     - `ABOVE`: $\text{Price} \ge \text{Target}$
     - `BELOW`: $\text{Price} \le \text{Target}$
     - `PCT_CHANGE_24H_ABOVE`: $\text{Change}_{24\text{h}} \ge \text{Target}\%$
     - `PCT_CHANGE_24H_BELOW`: $\text{Change}_{24\text{h}} \le -\text{Target}\%$
     - `TRAILING_STOP`: $\frac{\text{PeakPrice} - \text{CurrentPrice}}{\text{PeakPrice}} \times 100 \ge \text{Target}\%$
     - Technical Indicators (`RSI_14`, `SMA_CROSS`, `VOLUME_SPIKE`): Evaluated against `indicatorService.computeIndicatorsFromCandles()`.

---

### 4.2 Technical Indicator Math Engine (`services/indicatorService.js`)

All functions in `indicatorService.js` are pure, deterministic mathematical routines operating on chronological candlestick arrays (oldest to newest).

| Function | Inputs | Outputs | Algorithm & Domain Logic |
| :--- | :--- | :--- | :--- |
| `calculateRSI(closePrices, period = 14)` | `closePrices: number[]`, `period: number` | `number \| null` (0 to 100) | Uses **Wilder's Smoothed Moving Average**: computes initial simple average gain/loss over the first 14 periods, then smooths subsequent periods via $\text{AvgGain}_t = \frac{\text{AvgGain}_{t-1} \times 13 + \text{Gain}_t}{14}$, returning $100 - \frac{100}{1 + \text{RS}}$. |
| `calculateMACD(closePrices, fast = 12, slow = 26, sig = 9)` | `closePrices: number[]`, period numbers | `{ macdLine, signalLine, histogram, isBullishCross, isBearishCross }` | Computes 12-period EMA and 26-period EMA; $\text{MACD Line} = \text{EMA}_{12} - \text{EMA}_{26}$; $\text{Signal Line} = \text{EMA}_9(\text{MACD Line})$; $\text{Histogram} = \text{MACD} - \text{Signal}$. Detects crossovers by comparing $t-1$ and $t$ signs. |
| `calculateBollingerBands(closePrices, period = 20, mult = 2)` | `closePrices: number[]`, `period`, `mult` | `{ middleBand, upperBand, lowerBand, bandwidth, percentB, isSqueeze }` | Computes 20-period SMA ($\mu$) and population standard deviation ($\sigma$). $\text{Upper} = \mu + 2\sigma$, $\text{Lower} = \mu - 2\sigma$. $\text{Bandwidth} = \frac{\text{Upper} - \text{Lower}}{\mu} \times 100$. Flags `isSqueeze = true` when $\text{Bandwidth} < 5.0\%$ (volatility compression preceding a breakout). |
| `calculateATR(candles, period = 14)` | `candles: Array<{high, low, close}>`, `period` | `number \| null` | Computes True Range $\text{TR}_t = \max(H_t - L_t, |H_t - C_{t-1}|, |L_t - C_{t-1}|)$ and smooths over 14 periods using Wilder's smoothing. Used for risk rating and $1.5 \times \text{ATR}$ stop-loss placement. |
| `evaluate200WSMA(weeklyCloses, currentPrice)` | `weeklyCloses: number[]`, `currentPrice: number` | `{ sma200w, currentPrice, distancePct, isAtOrBelow200w, isApproaching200w, zone, candleCount, requiredCount, reason }` | Requires $\ge 200$ weekly candles. Computes 200-week SMA and percentage distance $\frac{\text{Price} - \text{SMA}_{200\text{W}}}{\text{SMA}_{200\text{W}}} \times 100$. Classifies macro cycle zones:<br>• `GENERATIONAL_VALUE` ($\text{Price} \le \text{SMA}_{200\text{W}}$)<br>• `APPROACHING_FLOOR` ($0\% < \text{Distance} \le +7.5\%$) <br>• `ABOVE_MACRO_AVERAGE` ($\text{Distance} > +7.5\%$) <br>• `INSUFFICIENT_DATA` ($< 200$ weekly bars, with explicit deficit count). |
| `evaluateSMACross(closePrices, short = 50, long = 200)` | `closePrices: number[]`, `short`, `long` | `{ smaShort, smaLong, prevSmaShort, prevSmaLong, isGoldenCross, isDeathCross, trend }` | Compares today's (`offset=0`) and yesterday's (`offset=1`) 50D and 200D SMAs. Flags `isGoldenCross` when $\text{SMA}_{50}$ crosses above $\text{SMA}_{200}$ and `isDeathCross` when $\text{SMA}_{50}$ crosses below $\text{SMA}_{200}$. |

---

### 4.3 Market Sentiment & Coin Deep Analysis (`services/sentimentService.js` & `services/analysisService.js`)

#### `sentimentService.evaluateSentiment({ change24h, change7d, recentDailyCandles, fngSnapshot })`
- **What it does**: Combines macro market emotion (Alternative.me Fear & Greed Index) with asset-specific price momentum and Japanese candlestick patterns.
- **Inputs**: 24h change %, 7d change %, last 5 daily OHLCV candles, optional pre-fetched F&G object.
- **Outputs**: `Promise<{ fearAndGreed, momentum, candlestickPatterns, compositeSentimentScore, sentimentSignal }>`
- **Important Logic**:
  - `detectCandlestickPatterns(recentCandles)` inspects body-to-range and wick ratios on the latest daily candles to identify **Hammer** (bullish lower-wick rejection after red day), **Shooting Star** (bearish upper-wick rejection), **Doji** (market indecision where $\text{body}/\text{range} < 10\%$), **Bullish Engulfing**, and **Bearish Engulfing**.
  - Computes `momentumScore = clamp(50 + (change24h * 2) + (change7d * 1.5), 0, 100)` and blends **40% Fear & Greed + 50% Momentum + 10% Candlestick Pattern Adjustment** into `compositeSentimentScore` (0–100).

#### `analysisService.performCoinAnalysis({ assetId, exchangeId = 1, userId })`
- **What it does**: Executes the full multi-dimensional analysis pipeline for an asset, generates executive recommendations and 200W SMA buy options, optionally enriches commentary via Google Gemini (`geminiService.generateMarketCommentary`), and persists the report in `asset_analysis_reports`.
- **Inputs**: `{ assetId: number, exchangeId?: number, userId: number }`
- **Outputs**: `Promise<AnalysisReport>`
- **Composite Scoring & Buy Option Algorithm**:
  1. **Technical Sub-Score (`calculateTechnicalScore`, 0–100)**: Starts at 50 neutral baseline. Adjusts by $\pm 15$ for SMA 50/200 Golden/Death alignment, $\pm 5$ for price vs. SMA 50, $\pm 15$ for RSI(14) oversold ($\le 30$) / overbought ($\ge 70$), $\pm 10$ for MACD crossovers, and $\pm 10$ for Bollinger Band `%B` extremes ($\le 10\%$ or $\ge 90\%$).
  2. **200W SMA Macro Bonus**: Adds **$+25$ points** when current price $\le$ 200W SMA (`GENERATIONAL_VALUE`) or **$+10$ points** when within $+7.5\%$ of the 200W SMA (`APPROACHING_FLOOR`).
  3. **Overall Composite Score**:
     $$\text{OverallScore} = \text{clamp}\left(\text{round}(0.50 \times \text{TechnicalScore} + 0.30 \times \text{SentimentScore} + \text{MacroBoost}), 0, 100\right)$$
  4. **Actionable Buy Option**: Generates a `buyOption` object containing `eligible`, `badge` (e.g., `"💎 Generational Value Buy (<= 200W SMA)"`), `targetEntry` ($\text{SMA}_{200\text{W}}$ or Bollinger Lower Band), `suggestedTakeProfit` (Bollinger Upper Band), and `suggestedStopLoss` ($\text{Price} - 1.5 \times \text{ATR}$).

---

### 4.4 Authentication, RBAC & Personal Access Tokens (`middleware/authMiddleware.js`, `services/authService.js`, `services/tokenService.js`)

- **`requireAuth(req, res, next)`**:
  - Checks `Authorization: Bearer <token>` first, then `Cookie: jwt_token=<token>`.
  - If the Bearer token starts with `cpat_`, delegates to `tokenService.verifyToken(token)`, which hashes the raw token with SHA-256, queries `api_tokens JOIN users WHERE token_hash = ? AND (expires_at IS NULL OR expires_at > NOW())`, and asynchronously updates `last_used_at = NOW()`.
  - Otherwise, validates stateless HMAC-SHA256 signature and `exp` timestamp via `authService.verifyToken(token)`.
  - On failure: returns `401 Unauthorized` JSON for `/api/*` or AJAX requests, or `302` redirects browser pages to `/login?redirect=<sanitized_path>` via `sanitizeRedirectUrl()`.
- **`requireScope(requiredScope)`**:
  - Allows browser JWT sessions unrestricted access; verifies that PAT requests (`req.user.isApiToken === true`) include `requiredScope` in `req.user.tokenScopes` (`read:alerts`, `write:alerts`, `read:markets`, `read:kpi`), returning `403 Forbidden` if missing.
- **`requireRole(expectedRoles)` / `requireAdmin`**:
  - Enforces case-insensitive role matching (`ADMIN` or `TRADER`), returning `403 Forbidden` on privilege mismatch.

---

### 4.5 Multi-Channel Notification & Reliability Engine (`services/notificationService.js` & `services/cryptoService.js`)

- **`cryptoService.encrypt(plaintext)` / `decrypt(ciphertext)`**:
  - Uses **AES-256-GCM** with a 32-byte key derived from `ENCRYPTION_KEY`. Stores values in the format `enc:v1:<iv_hex>:<authTag_hex>:<ciphertext_hex>`. Gracefully passes through legacy plaintext values during migration.
- **`notificationService.deliverSingleAlert(alert)` & `processRetryQueue()`**:
  - Loads user preferences from `user_notification_preferences`, decrypts Telegram/Discord targets, and checks `isWithinQuietHours(prefs)` using `Intl.DateTimeFormat` in the user's configured timezone (e.g. `Asia/Singapore`).
  - If within quiet hours, logs status `SUPPRESSED` in `notification_log`.
  - Dispatches via `TELEGRAM`, `DISCORD`, `EMAIL`, or `IN_APP`. If a network error occurs, schedules an exponential backoff retry in `notification_log` ($\text{Delay} = 30\text{s} \times 2^{\text{attempt}-1}$, up to `max_attempts = 3`), processed periodically by `schedulerService.js`.

---

## 5. Data Flow

### 5.1 Flow A: Market Synchronization, Alert Evaluation & Real-Time Push

```mermaid
sequenceDiagram
    participant Sched as Scheduler / POST /refresh
    participant Price as priceService.refreshAllPrices()
    participant CCXT as CCXT Exchanges / Fallback
    participant DB as MariaDB (crypto_alerts_db)
    participant Ind as indicatorService
    participant Notif as notificationService
    participant SSE as sseService (/api/stream)

    Sched->>Price: Trigger refresh cycle
    loop For each tracked Asset & active Exchange
        Price->>CCXT: Fetch OHLCV ('1d', '4h', '1h', '1w') & D1 close
        CCXT-->>Price: Candlestick series (or fallback_d1.json)
        Price->>DB: UPSERT asset_ohlcv & UPDATE assets (last_d1_close, change_24h_pct)
    end
    Price->>DB: UPDATE price_alerts SET peak_price = GREATEST(...) WHERE TRAILING_STOP
    Price->>DB: SELECT untriggered alerts (PRICE, PCT_CHANGE_24H, TRAILING_STOP)
    Price->>DB: SELECT untriggered indicator alerts (RSI_14, SMA_CROSS, VOLUME_SPIKE)
    Price->>Ind: computeIndicatorsFromCandles(candleRows)
    Ind-->>Price: RSI(14), SMA 50/200 Cross, Volume Spike ratio
    Price->>DB: UPDATE price_alerts SET is_triggered = TRUE, triggered_at = NOW()
    Price->>DB: INSERT INTO alert_events (event_type = 'TRIGGERED', ...)
    Price--)Notif: dispatchNotificationsAsync(newlyTriggeredAlerts)
    Notif->>DB: Decrypt target, check Quiet Hours, INSERT/UPDATE notification_log
    Price->>SSE: broadcastPriceUpdate() + broadcastAlertTrigger() + broadcastKPIUpdate()
    SSE-->>Sched: Push live DOM updates & toast alerts to connected browsers
```

### 5.2 Flow B: Coin Deep Analysis & 200W SMA Generational Buy Option

```mermaid
sequenceDiagram
    participant User as Trader UI (🔍 Analyze)
    participant Route as POST /api/assets/:id/analysis
    participant Anal as analysisService.performCoinAnalysis()
    participant DB as MariaDB (asset_ohlcv & reports)
    participant Ind as indicatorService
    participant Sent as sentimentService
    participant Gem as geminiService

    User->>Route: Click "🔍 Analyze" on Asset Card
    Route->>Anal: performCoinAnalysis({ assetId, exchangeId, userId })
    Anal->>DB: SELECT asset metadata, 250 '1d' candles, 208 '1w' candles
    Anal->>Ind: Compute RSI(14), SMA 20/50/200, MACD(12,26,9), Bollinger Bands(20,2), ATR(14)
    Anal->>Ind: evaluate200WSMA(weeklyCloses, currentPrice)
    Ind-->>Anal: sma200w, distancePct, zone ('GENERATIONAL_VALUE' if price <= 200W SMA)
    Anal->>Sent: evaluateSentiment({ change24h, change7d, recentDailyCandles })
    Sent-->>Anal: Fear & Greed Index + Candlestick Patterns + compositeSentimentScore
    Anal->>Anal: Calculate Technical Score (50%), Sentiment Score (30%), Macro Boost (+25 pts)
    Anal->>Gem: generateMarketCommentary(reportContext) (Optional LLM / Rule Fallback)
    Anal->>DB: INSERT INTO asset_analysis_reports (scores, signal, metrics_json)
    Anal-->>Route: Full Report + buyOption payload
    Route-->>User: Render SweetAlert2 Modal with Score Gauge, 200W SMA Banner, PDF Print & 1-Click Buy Alert
```

---

## 6. Testing

The project uses Node.js's built-in test runner (`node:test`) and strict assertion library (`node:assert/strict`), executing **97 unit and integration tests** across 6 test suites without requiring external test frameworks.

### 6.1 Running the Test Suite

```bash
# Run all unit and route integration tests inside crypto_alerts
cd /home/leekwan/code/cico/crypto_alerts
npm test

# Run a single test file directly
node --test test/unit.test.js
node --test test/routes.test.js
node --test test/auth.test.js
node --test test/notification.test.js
```

### 6.2 Test Suite Breakdown

| Test File | Scope & Verification Coverage |
| :--- | :--- |
| **[test/unit.test.js](file:///home/leekwan/code/cico/crypto_alerts/test/unit.test.js)** | • Offline fallback price loading (`fallback_d1.json`)<br>• Master `sql/schema.sql` verification across all 11 tables and foreign keys<br>• Alert trigger evaluation math (`ABOVE`, `BELOW`, `PCT_CHANGE_24H`, `TRAILING_STOP` high-watermark)<br>• Technical indicators: `RSI_14`, `SMA_CROSS`, `VOLUME_SPIKE`, `200W SMA` zone detection, `MACD`, `Bollinger Bands`, `ATR`<br>• `sentimentService` Fear & Greed classification, Hammer/Engulfing candlestick detection, and composite scoring<br>• `analysisService` technical/sentiment scoring, risk level classification, and 200W SMA Generational Value summary generation<br>• `tokenService` PAT generation (`cpat_...`), SHA-256 hashing, and scope filtering<br>• `sseService` client registration, packet formatting, and broadcast fan-out<br>• `geminiService` model resolution and deterministic fallback commentary |
| **[test/routes.test.js](file:///home/leekwan/code/cico/crypto_alerts/test/routes.test.js)** | • Full HTTP integration tests using an ephemeral Express server and mocked MariaDB connection pool<br>• Auth guards, IDOR prevention, XSS input sanitization, and RBAC (`ADMIN` vs `TRADER`) across `/api/admin/*`<br>• Alert CRUD, Technical Indicator alert creation, Audit Trail (`/api/alerts/:id/events`), and Chart Data annotations<br>• Watchlist reordering, pinning, and portfolio holdings P/L (`/api/watchlist/:id/portfolio`)<br>• SSE live streaming handshake (`GET /api/stream`)<br>• CSV/JSON exports (`/api/alerts.csv`, `/api/alerts.json`), OpenAPI spec (`/api/openapi.json`), Swagger UI (`/api/docs`), and PAT management (`/api/tokens`)<br>• Coin Deep Analysis endpoints (`POST /api/assets/:id/analysis`, `GET /api/assets/:id/analysis/latest`, `GET /api/reports/:id.json`, `GET /reports/:id/print`) |
| **[test/auth.test.js](file:///home/leekwan/code/cico/crypto_alerts/test/auth.test.js)** | • `crypto.scrypt` password hashing uniqueness and constant-time verification<br>• HMAC-SHA256 JWT token generation, claim decoding, and tampered signature rejection<br>• `sanitizeRedirectUrl` open-redirect attack prevention (`//evil.com`, `/\evil.com`, external schemes)<br>• `requireRole` middleware enforcement |
| **[test/notification.test.js](file:///home/leekwan/code/cico/crypto_alerts/test/notification.test.js)** | • Multi-channel message formatting (`TELEGRAM`, `DISCORD`, `EMAIL`, `IN_APP`)<br>• Simulated webhook/bot dispatch and privacy target masking |
| **[test/integration.test.js](file:///home/leekwan/code/cico/crypto_alerts/test/integration.test.js)** | • MariaDB pool export validation and end-to-end `priceService.refreshAllPrices()` workflow execution with mocked database queries |
| **[test/real_db.test.js](file:///home/leekwan/code/cico/crypto_alerts/test/real_db.test.js)** | • Live MariaDB connectivity and schema verification when a local database instance is active |
