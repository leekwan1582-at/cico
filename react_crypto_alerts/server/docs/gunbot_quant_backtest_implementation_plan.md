# Gunbot Quant (GQ) Strategy & Backtesting Integration Plan (`react_crypto_alerts`)

**Document Version**: 1.0  
**Target Platform**: React Crypto Daily Alerts & Market Intelligence (`react_crypto_alerts` / `algopulse-app`)  
**Reference Specification**: `docs/gunbot/Gunbot_Quant.pdf` & `AGENTS.md`

---

## 1. Executive Summary & Architectural Strategy

This plan defines the phased integration of **Gunbot Quant (GQ)** quantitative screening, multi-strategy backtesting, and **Gunbot Agents** AI strategy comparison into the decoupled **React 19 + Vite SPA (`react_crypto_alerts/client/`)** and **Express 5 + MariaDB REST API (`react_crypto_alerts/server/`)**.

Rather than implementing all 43 Gunbot strategies in a single pass—several of which target 1m/5m Forex pairs or require custom JS sandboxes—the integration is structured into **four sequential phases (Phase 0 through Phase 3)**:

- **Phase 0**: Master Text Prompt & UI/UX Blueprint for the `/backtest` Endpoint UI (`BacktestPage.jsx`), enabling rapid UI scaffolding, interactive parameter tuning, ApexCharts Equity & Drawdown visualization, Side-by-Side Strategy Comparison, and AI Agent Trade-Off synthesis.
- **Phase 1**: Core Backtesting Engine (`backtestService.js`), Database Schema (`016_add_strategies_and_backtests.sql`), REST API Endpoints (`/api/backtest/*`, `/api/strategies/*`), 8 Flagship Spot & Grid Strategies (`#01/#02 SpotGrid`, `#03 StepGrid Hybrid`, `#05 Strategy Builder`, `#12/#42 SuperTrend + 150 EMA`, `#14 BB + RSI + ADX`, `#34 Cross EMA`, `#35/#36 Simple MACD + EMA/SMA`, `#40 Brahmos Confluence`), and Gemini AI Strategy Comparison Agent.
- **Phase 2**: Advanced Channels, Oscillators & Pattern Systems (+16 Strategies: `#07`, `#08`, `#09`, `#13`, `#15`, `#16`, `#17`, `#19`, `#20`, `#21`, `#25`, `#26`, `#27`, `#33`, `#39`, `#41`, `#43 QFL 3C Base-Crack Scalper`).
- **Phase 3**: Intraday Scalper Variants, Pivot Systems, Futures Hedge Simulation & Custom Rule Editor (+Remaining Strategies: `#04`, `#06`, `#10`, `#11`, `#18`, `#22`–`#24`, `#28`–`#32`, `#37`, `#38`).

---

## 2. Phase 0 — Master Text Prompt to Create the `/backtest` Endpoint UI

Use the following self-contained text prompt to generate or scaffold the `/backtest` route UI in `react_crypto_alerts/client/` while strictly adhering to `AGENTS.md` coding standards (`wouter`, `jotai`, `axios`, `formik` + `yup`, `prop-types`, Bootstrap 5.3 adaptive dark/light theme, `sweetalert2`, and `react-apexcharts`).

### 2.1 Copy-Ready UI Generation Prompt

```markdown
### Prompt: Build the Gunbot Quant Strategy & Backtesting Page (`/backtest`) for `react_crypto_alerts`

You are building the **Gunbot Quant Strategy & Backtesting Page** (`/backtest`) for the `react_crypto_alerts` React 19 + Vite SPA (`react_crypto_alerts/client/`), following all coding standards in `AGENTS.md`.

#### 1. Routing & Navigation (`wouter`)
- Add a new route `<Route path="/backtest" component={BacktestPage} />` in `client/src/App.jsx`.
- Add a **`🧪 Backtest`** navigation button on the main `Navbar.jsx` (next to `🪙 Watchlist` and `🩺 Health`) using `<Link href="/backtest">` so authenticated traders can jump between the Live Dashboard (`/`) and the Quant Strategy Lab (`/backtest`).

#### 2. State Management (`jotai` in `client/src/atoms/cryptoAlertsAtoms.js`)
Add the following atoms (all named with the `*Atom` suffix):
- `strategiesCatalogAtom`: Array of available Gunbot Quant strategy definitions and default parameters.
- `savedStrategiesAtom`: Array of user-saved strategy presets loaded from `GET /api/strategies`.
- `activeBacktestConfigAtom`: Current strategy & simulation parameters selected in the configuration panel.
- `backtestResultAtom`: Latest single-strategy or batch-watchlist simulation output (`metrics`, `equityCurve`, `drawdownSeries`, `trades`, `candlesWithMarkers`, `aiComparison`).
- `comparisonResultsAtom`: Array of isolated strategy simulation runs on the same candle range and capital for side-by-side comparison.

#### 3. Page Layout & Component Hierarchy (`client/src/pages/BacktestPage.jsx`)
Design a responsive Bootstrap 5.3 workspace supporting both `[data-bs-theme="dark"]` and `[data-bs-theme="light"]` with three main zones:

##### Zone A: Top Quant Mode & Execution Header Bar
- **Mode Switcher Tabs**:
  1. `📈 Single Strategy Backtest` (Deep-dive simulation on 1 asset or batch across the entire watchlist)
  2. `⚖️ Multi-Strategy Comparison` (Gunbot Agents workflow: run 2–4 strategies on identical candles & capital and compare return, drawdown, and win rate)
  3. `🗂️ Saved Strategy Presets` (Load, export Gunbot JSON config, or deploy strategy as a live dashboard alert)
- **Quick Action Buttons**:
  - `▶️ Run Simulation` (Primary button with loading spinner)
  - `🤖 Ask Gemini AI to Explain Trade-Offs` (Triggers AI synthesis modal/panel comparing active runs)
  - `🔔 Deploy as Live Alert` (Pre-fills `editingAlertAtom` and opens the SweetAlert2 `AlertForm` popup)
  - `📥 Export Gunbot JSON` (Downloads a Gunbot-compatible strategy JSON profile)

##### Zone B: Left Configuration Drawer (`col-lg-4 col-md-5`) — `BacktestConfigForm.jsx`
Build a `<Formik>` + `<Yup>` validated form supporting:
1. **Market & Timeframe Scope**:
   - **Execution Scope**: `SINGLE_PAIR` (select from `assetsAtom`, e.g. `BTC/USDT`) or `WATCHLIST_BATCH` (simulate across all watchlist pairs).
   - **Exchange Feed**: Select from `exchangesAtom` (default: `OKX Singapore`).
   - **Candle Timeframe**: `1h` | `4h` | `1d` | `1w` (default: `1d`).
   - **Lookback Window**: `30` | `90` | `180` | `250` candles (default: `180`).
2. **Capital, Sizing & Fee Model**:
   - `initial_capital`: `$100` to `$1,000,000` USDT (default: `10000`).
   - `position_size_pct`: `5%` to `100%` of equity per trade (default: `25%`).
   - `fee_pct`: `0.0%` to `1.0%` maker/taker fee per fill (default: `0.1%`).
   - `slippage_pct`: `0.0%` to `0.5%` (default: `0.05%`).
3. **Strategy Selector & Dynamic Parameter Controls**:
   Group strategies using `<optgroup>` matching `Gunbot_Quant.pdf`:
   - **Core Grid & Composable Paths**:
     - `SPOT_GRID_ADVANCED` (`#01/#02 SpotGrid + DCA`: `grid_step_pct`, `max_buy_count`, `take_profit_pct`, `dca_multiplier`)
     - `STEP_GRID_HYBRID` (`#03 StepGrid Family`: `step_atr_mult`, `trailing_pct`, `max_dca_steps`)
     - `STRATEGY_BUILDER` (`#05 Composable Builder`: `entry_method`, `confirmation_filter`, `exit_method`, `trailing_stop_pct`)
   - **Momentum & Trend Scalpers**:
     - `SUPERTREND_150_EMA` (`#12/#42 SuperTrend + 150 EMA`: `atr_period`, `atr_multiplier`, `ema_filter_period`)
   - **Breakout & Channel Systems**:
     - `BB_RSI_ADX_MEAN_REV` (`#14 Bollinger Bands + RSI + ADX`: `bb_period`, `bb_stddev`, `rsi_oversold`, `rsi_overbought`, `adx_max_threshold`)
   - **EMA, MACD & Confluence Systems**:
     - `CROSS_EMA_SYSTEM` (`#34 Cross EMA`: `fast_ema`, `slow_ema`, `rsi_filter_enabled`)
     - `SIMPLE_MACD_EMA` (`#35/#36 Simple MACD + EMA/SMA`: `trend_ma_period`, `macd_fast`, `macd_slow`, `macd_signal`, `trailing_stop_pct`)
     - `BRAHMOS_CONFLUENCE` (`#40 Brahmos Confluence`: `fast_ma`, `slow_ma`, `rsi_threshold`, `volume_spike_mult`)
4. **Global Risk Controls**:
   - `take_profit_pct`: `0.5%` to `200%` (default: `6.0%`)
   - `stop_loss_pct`: `0.5%` to `50%` (default: `3.5%`)
   - `trailing_stop_pct`: Optional trailing drawdown exit (`0%` = disabled, `0.5%–30%`)

##### Zone C: Right Quantitative Analytics & Charting Workspace (`col-lg-8 col-md-7`)
1. **12-Card Quantitative KPI Ribbon (`BacktestKpiGrid.jsx`)**:
   - **Net Profit ($ & ROI %)** (green/red badge)
   - **Buy & Hold Benchmark (%) & Alpha (%)**
   - **Final Equity ($ USDT)**
   - **Win Rate (%)** (`Winning Trades / Total Trades`)
   - **Profit Factor** (`Gross Profit / Gross Loss`)
   - **Max Drawdown (% & $)**
   - **Sharpe Ratio** (annualized risk-adjusted return)
   - **Sortino Ratio** (downside risk-adjusted return)
   - **Expectancy per Trade ($ & %)**
   - **Total Closed Trades & Avg Hold Duration**
   - **Market Exposure (%)** (% of bars with open position)
   - **Total Exchange Fees Paid ($)**
2. **Interactive Visualization Tabs (`BacktestChartsPanel.jsx` via `react-apexcharts`)**:
   - **Tab 1 — Equity Curve vs. Buy & Hold Benchmark**: Dual-series ApexCharts area/line chart comparing strategy portfolio equity against passive Buy & Hold over the same timestamps.
   - **Tab 2 — Price Candlesticks & Trade Execution Markers**: Candlestick chart overlaid with indicator lines (EMA/SMA/BB/SuperTrend) and annotated with `🟢 BUY @ $X` and `🔴 SELL @ $Y (+Z%)` point markers.
   - **Tab 3 — Underwater Drawdown (%) Curve**: Red area chart plotting peak-to-trough percentage drawdown across the backtest window.
3. **Gunbot Agents AI Strategy Review Card (`BacktestAiReviewCard.jsx`)**:
   - Displays Gemini AI (`gemini-3.1-flash-lite`) or deterministic quant synthesis explaining:
     - **Regime Fit**: Why the strategy outperformed or underperformed Buy & Hold (trend vs. sideways chop).
     - **Risk & Drawdown Diagnosis**: Evaluation of Max Drawdown, Profit Factor, and fee drag.
     - **Parameter Tuning Suggestion**: Concrete adjustments (e.g., widening stop-loss or adding ADX filter).
4. **Side-by-Side Multi-Strategy Comparison Table (when in Comparison Mode)**:
   - Compares 2–4 selected strategies run on identical candles & starting capital across `Net ROI %`, `Max Drawdown %`, `Win Rate %`, `Profit Factor`, `Sharpe`, and `Trade Count`, highlighting the top risk-adjusted performer.
5. **Recorded Trade Fills & Audit Log Table (`BacktestTradesTable.jsx`)**:
   - Paginated/scrollable table of every simulated fill: `#`, `Pair`, `Side (LONG/GRID_BUY/SELL)`, `Entry Time`, `Entry Price`, `Exit Time`, `Exit Price`, `Qty`, `Fee ($)`, `Net PnL ($)`, `Net PnL (%)`, and `Exit Trigger Badge` (`SIGNAL_EXIT`, `TAKE_PROFIT`, `STOP_LOSS`, `TRAILING_STOP`, `GRID_STEP`).
```

---

## 3. Phased Strategy & Backtesting Implementation Roadmap

### Phase 0: `/backtest` Endpoint UI Scaffold & Prompt Specification (Current)
- **Deliverables**:
  - Save this complete evaluation, Phase 0 UI prompt, and Phase 1–3 implementation roadmap to `docs/gunbot_quant_backtest_implementation_plan.md`.
  - Optional interactive UI prototype or immediate progression to Phase 1 full-stack implementation.

---

### Phase 1: Core Backtesting Engine, 8 Flagship Strategies & Gemini Quant Agent
- **Step 1.1 — Database Migration (`react_crypto_alerts/server/sql/016_add_strategies_and_backtests.sql` & `schema.sql`)**:
  - Create `trading_strategies` table (`id`, `user_id INT UNSIGNED`, `name`, `strategy_code`, `timeframe`, `params_json`, `is_default`, `created_at`).
  - Create `backtest_runs` table (`id`, `user_id INT UNSIGNED`, `asset_id INT UNSIGNED NULL`, `exchange_id INT`, `strategy_code`, `timeframe`, `initial_capital`, `net_roi_pct`, `max_drawdown_pct`, `win_rate_pct`, `profit_factor`, `sharpe_ratio`, `total_trades`, `summary_json`, `created_at`).
- **Step 1.2 — Expand `indicatorService.js` with Rolling Series & Missing Phase 1 Indicators**:
  - Add rolling array calculators so backtest loops can evaluate indicators bar-by-bar without lookahead bias:
    - `calculateRollingRSI(closes, period)`
    - `calculateRollingSMA(closes, period)` & `calculateRollingEMA(closes, period)`
    - `calculateRollingMACD(closes, fast, slow, signal)`
    - `calculateRollingBollingerBands(closes, period, mult)`
    - `calculateRollingATR(candles, period)`
    - `calculateRollingSuperTrend(candles, atrPeriod, multiplier)` (New — for `#12` & `#42`)
    - `calculateRollingADX(candles, period)` (New — for `#14` range/trend filtering)
- **Step 1.3 — Build `server/services/backtestService.js`**:
  - Implement bar-by-bar portfolio simulator (no lookahead bias; fee & slippage deduction on every fill; intra-candle High/Low check for Stop-Loss and Take-Profit).
  - Implement the **8 Flagship Phase 1 Strategies**:
    1. `SPOT_GRID_ADVANCED` (`#01/#02` Gridbots / SpotGrid + DCA)
    2. `STEP_GRID_HYBRID` (`#03` StepGrid family)
    3. `STRATEGY_BUILDER` (`#05` Composable Entry + Confirmation + Exit + Trailing Stop)
    4. `SUPERTREND_150_EMA` (`#12/#42` SuperTrend with 150 EMA & Breakout Zone)
    5. `BB_RSI_ADX_MEAN_REV` (`#14` Bollinger Bands, RSI and ADX)
    6. `CROSS_EMA_SYSTEM` (`#34` Cross EMA Trading System)
    7. `SIMPLE_MACD_EMA` (`#35/#36` Simple MACD and EMA/SMA)
    8. `BRAHMOS_CONFLUENCE` (`#40` Brahmos Multi-Indicator Confluence)
  - Implement `compareStrategies()` (runs multiple strategies on identical candles & capital) and `analyzeBacktestWithAI()` via `geminiService.js` (with deterministic fallback).
- **Step 1.4 — Expose REST API Endpoints in `server/routes/alertRoutes.js`**:
  - `GET /api/strategies/catalog` — Lists all supported Gunbot Quant strategies, parameter schemas, and default values.
  - `GET /api/strategies` / `POST /api/strategies` / `DELETE /api/strategies/:id` — Manage saved user strategy presets.
  - `POST /api/backtest/run` — Execute single-pair or batch-watchlist backtest and optionally persist run summary.
  - `POST /api/backtest/compare` — Execute side-by-side multi-strategy comparison on identical candles + Gemini AI trade-off commentary.
  - `GET /api/backtest/history` — Retrieve recent saved backtest runs for the user.
- **Step 1.5 — Build React `/backtest` Page & Components (`client/src/`)**:
  - Implement `BacktestPage.jsx`, `BacktestConfigForm.jsx`, `BacktestKpiGrid.jsx`, `BacktestChartsPanel.jsx`, `BacktestTradesTable.jsx`, and `Navbar.jsx` link (`🧪 Backtest`).
- **Step 1.6 — Automated Unit & Integration Testing**:
  - Backend: `server/test/backtest.test.js` verifying all 8 strategies, fee/drawdown/Sharpe math, and REST endpoints.
  - Frontend: `client/src/tests/BacktestPage.test.jsx` verifying Formik validation, simulation execution, KPI rendering, and comparison mode.

---

### Phase 2: Advanced Channels, Oscillators & Pattern Systems (+16 Strategies)
- **Indicators Added to `indicatorService.js`**:
  - Commodity Channel Index (`CCI`), `RSIOMA`, `Stochastic (%K, %D)`, `StochRSI`, `Parabolic SAR (PSAR)`, `Keltner Channels`, `GMMA (Guppy 6 Fast + 6 Slow EMAs)`, `Bullish/Bearish Engulfing Pattern Detector`, and `QFL Base Support & Crack Detector`.
- **Strategies Unlocked**:
  - `#07` TradingView Alert Webhook Simulator
  - `#08` Double CCI and RSIOMA
  - `#09` Scalp with EMA Predictive
  - `#13` EMA Bands / Guppy Scalping
  - `#15` Keltner Channels and EMA
  - `#16` Parabolic SAR and Fibonacci
  - `#17` Levels with GMMA Slow Filter
  - `#19` Keltner Scalping Trading System
  - `#20` Scalp Pattern Trading System (Engulfing)
  - `#21` The Anti Trading System (Stochastic MA)
  - `#25` Parabolic SAR Trend Scalper
  - `#26` EMA Band Scalp
  - `#27` Parabolic SAR and CCI
  - `#33` Forex Profit System (EMA 10/25/50 + PSAR)
  - `#39` CI System (Patterns + Stochastic + EMA 5/13)
  - `#41` CCI Stochastic GMMA
  - `#43` QFL 3C Scalper (Base-Crack staged recovery)

---

### Phase 3: Intraday Scalper Variants, Pivot Systems, Futures Hedge & Custom JS Rule Editor (+Remaining Strategies)
- **Capabilities Added**:
  - Sub-hour (`15m`) candle ingestion option, Pivot Point support/resistance calculator, Awesome Oscillator (`AO`), Tom Demark (`TD`) trendline break detector, Futures long/short hedge simulation (`#04`), and a safe sandboxed Custom Rule Expression Editor (`#06`).
- **Strategies Unlocked**:
  - `#04` FuturesGrid + StepGridHedge
  - `#06` Custom Strategy Rule Editor
  - `#10` Neptune Trading System (BB + EMA + Awesome Oscillator)
  - `#11` Hybrid FX Framework
  - `#18` Bollinger Band Scalp
  - `#22` Extreme Scalping Modified (Gann HiLo / DSS Bressert / LSMA)
  - `#23` Action Trade Trading System
  - `#24` 1 Min Scalper Trading System
  - `#28` 5 Minute Intraday Trading System
  - `#29` Simple Scalper (Pivot exits)
  - `#30` Williams Trade Modified
  - `#31` Super Scalping
  - `#32` Pocket Rocket
  - `#37` 5 Minute EMA Intraday
  - `#38` Tom Demark FX System
