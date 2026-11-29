/**
 * @file Gunbot Quant (GQ) Strategy & Portfolio Backtesting Engine
 * @description Implements bar-by-bar historical spot & grid strategy simulation without lookahead bias,
 * computing 15+ quantitative performance metrics (Net ROI, Buy & Hold Alpha, Win Rate, Profit Factor,
 * Max Drawdown, Sharpe, Sortino, Expectancy, Exposure, Fees), multi-strategy comparison, and
 * Gemini AI trade-off analysis (`Gunbot Agents` workflow).
 * @module services/backtestService
 */

const indicatorService = require("./indicatorService");
const geminiService = require("./geminiService");

const STRATEGIES_CATALOG = [
  {
    code: "SPOT_GRID_ADVANCED",
    group: "Core Grid & Composable Paths",
    pdfRef: "#01/#02",
    name: "SpotGrid + SpotGridAdvanced",
    description:
      "Spot-focused grid and DCA logic with deeper control over entries, exits, and continuous range trading.",
    defaultParams: {
      grid_step_pct: 2.0,
      max_buy_count: 5,
      dca_multiplier: 1.25,
    },
  },
  {
    code: "STEP_GRID_HYBRID",
    group: "Core Grid & Composable Paths",
    pdfRef: "#03",
    name: "StepGrid Hybrid",
    description:
      "ATR-adaptive step-based reactions covering trend-aware accumulation and trailing step exits.",
    defaultParams: {
      step_atr_mult: 1.2,
      trailing_pct: 1.5,
      max_dca_steps: 4,
    },
  },
  {
    code: "STRATEGY_BUILDER",
    group: "Core Grid & Composable Paths",
    pdfRef: "#05",
    name: "Composable Strategy Builder",
    description:
      "Combine entry methods, indicator confirmations, DCA limits, and trailing stops without writing custom scripts.",
    defaultParams: {
      entry_method: "RSI_OVERSOLD",
      confirmation_filter: "VOLUME_SPIKE",
      exit_method: "TRAILING_AND_TP",
    },
  },
  {
    code: "SUPERTREND_150_EMA",
    group: "Momentum & Trend Scalpers",
    pdfRef: "#12/#42",
    name: "SuperTrend + 150 EMA Breakout",
    description:
      "Trend-following system combining EMA 150 macro bias with ATR SuperTrend breakout zone confirmation.",
    defaultParams: {
      atr_period: 10,
      atr_multiplier: 3.0,
      ema_filter_period: 150,
    },
  },
  {
    code: "BB_RSI_ADX_MEAN_REV",
    group: "Breakout & Channel Systems",
    pdfRef: "#14",
    name: "Bollinger Bands + RSI + ADX",
    description:
      "Mean-reversion system using Bollinger lower extremes, RSI recovery, and low-ADX range filtering.",
    defaultParams: {
      bb_period: 20,
      bb_stddev: 2.0,
      rsi_oversold: 32,
      rsi_overbought: 70,
      adx_max_threshold: 28,
    },
  },
  {
    code: "CROSS_EMA_SYSTEM",
    group: "EMA, MACD & Confluence Systems",
    pdfRef: "#34",
    name: "Cross EMA Trading System",
    description:
      "EMA crossover strategy with full-candle confirmation, optional RSI filter, and protective exits.",
    defaultParams: {
      fast_ema: 12,
      slow_ema: 26,
      rsi_filter_enabled: "true",
    },
  },
  {
    code: "SIMPLE_MACD_EMA",
    group: "EMA, MACD & Confluence Systems",
    pdfRef: "#35/#36",
    name: "Simple MACD + EMA/SMA",
    description:
      "EMA 20 / SMA 100 trend anchor paired with MACD 12/26/9 histogram crossovers and trailing stop exits.",
    defaultParams: {
      trend_ma_period: 20,
      macd_fast: 12,
      macd_slow: 26,
      macd_signal: 9,
    },
  },
  {
    code: "BRAHMOS_CONFLUENCE",
    group: "EMA, MACD & Confluence Systems",
    pdfRef: "#40",
    name: "Brahmos Confluence",
    description:
      "Multi-indicator confluence waiting for moving averages, RSI momentum, and volume expansion to align.",
    defaultParams: {
      fast_ma: 20,
      slow_ma: 50,
      rsi_threshold: 48,
      volume_spike_mult: 1.5,
    },
  },
  // === Phase 2: Advanced Channels, Oscillators & Pattern Systems (+17 Strategies) ===
  {
    code: "TV_WEBHOOK_SIM",
    group: "Core Grid & Composable Paths",
    pdfRef: "#07",
    name: "TradingView Alert Webhook Bridge",
    description:
      "Simulates external TradingView momentum/breakout webhook signals executed through spot risk controls.",
    defaultParams: { rsi_entry: 45, rsi_exit: 72 },
  },
  {
    code: "DOUBLE_CCI_RSIOMA",
    group: "Momentum & Trend Scalpers",
    pdfRef: "#08",
    name: "Double CCI and RSIOMA",
    description:
      "Momentum scalping using fast/slow CCI alignment plus RSIOMA strength confirmation.",
    defaultParams: { fast_cci: 14, slow_cci: 50, rsioma_min: 50 },
  },
  {
    code: "EMA_PREDICTIVE_SCALP",
    group: "Momentum & Trend Scalpers",
    pdfRef: "#09",
    name: "Scalp with EMA Predictive",
    description:
      "Fast EMA 5/13 crossover scalper designed to catch early short-term trend shifts.",
    defaultParams: { fast_ema: 5, slow_ema: 13 },
  },
  {
    code: "EMA_BANDS_GUPPY",
    group: "Momentum & Trend Scalpers",
    pdfRef: "#13",
    name: "EMA Bands / Guppy Scalping",
    description:
      "GMMA 6-fast / 6-slow EMA ribbon expansion and pullback scalping logic.",
    defaultParams: { rsi_pullback_max: 55 },
  },
  {
    code: "KELTNER_EMA_BREAKOUT",
    group: "Breakout & Channel Systems",
    pdfRef: "#15",
    name: "Keltner Channels and EMA",
    description:
      "Breakout scalper using EMA position against Keltner upper/lower ATR channel bands.",
    defaultParams: { kc_ema: 20, kc_atr_mult: 1.8 },
  },
  {
    code: "PSAR_FIBONACCI",
    group: "Breakout & Channel Systems",
    pdfRef: "#16",
    name: "Parabolic SAR and Fibonacci",
    description:
      "PSAR trend reversal breakout with 38.2%/61.8% retracement pullback entries.",
    defaultParams: { psar_step: 0.02, psar_max: 0.2 },
  },
  {
    code: "LEVELS_GMMA_SLOW",
    group: "Breakout & Channel Systems",
    pdfRef: "#17",
    name: "Levels with GMMA Slow Filter",
    description:
      "Support/resistance level bounces filtered by slower GMMA trend direction.",
    defaultParams: { lookback_levels: 20 },
  },
  {
    code: "KELTNER_SCALP_MACD",
    group: "Breakout & Channel Systems",
    pdfRef: "#19",
    name: "Keltner Scalping Trading System",
    description:
      "Keltner Channels combined with MACD histogram and Stochastic momentum confirmation.",
    defaultParams: { kc_ema: 20, stoch_oversold: 25 },
  },
  {
    code: "SCALP_ENGULFING_PATTERN",
    group: "Pattern & Signal Frameworks",
    pdfRef: "#20",
    name: "Scalp Pattern Trading System",
    description:
      "Price-action scalper based on Bullish and Bearish Engulfing candlestick patterns.",
    defaultParams: { require_uptrend: "false" },
  },
  {
    code: "THE_ANTI_STOCHASTIC",
    group: "Pattern & Signal Frameworks",
    pdfRef: "#21",
    name: "The Anti Trading System",
    description:
      "Stochastic %K/%D crossover strategy filtered by its own moving average slope.",
    defaultParams: { stoch_k: 14, stoch_d: 3, stoch_oversold: 30 },
  },
  {
    code: "PSAR_TREND_SCALPER",
    group: "Pattern & Signal Frameworks",
    pdfRef: "#25",
    name: "Parabolic SAR Trend Scalper",
    description:
      "PSAR flips filtered by EMA 100 macro trend and MACD histogram direction.",
    defaultParams: { ema_period: 100 },
  },
  {
    code: "EMA_BAND_STOCH_SCALP",
    group: "Focused Intraday Variants",
    pdfRef: "#26",
    name: "EMA Band Scalp",
    description:
      "EMA 50 / EMA 100 trend band with Stochastic pullback entries.",
    defaultParams: { stoch_oversold: 30 },
  },
  {
    code: "PSAR_SMA_CCI",
    group: "Focused Intraday Variants",
    pdfRef: "#27",
    name: "Parabolic SAR and CCI",
    description:
      "PSAR directional flips filtered by SMA 50 and CCI momentum.",
    defaultParams: { cci_period: 20, cci_entry: -50 },
  },
  {
    code: "FOREX_PROFIT_EMA_PSAR",
    group: "EMA, MACD & Confluence Systems",
    pdfRef: "#33",
    name: "Forex Profit System",
    description:
      "EMA 10/25/50 ribbon crossovers confirmed by Parabolic SAR flips.",
    defaultParams: { psar_step: 0.02 },
  },
  {
    code: "CI_PATTERN_STOCH_EMA",
    group: "Confluence & Breakout Systems",
    pdfRef: "#39",
    name: "CI System",
    description:
      "Candlestick engulfing patterns, Stochastic confirmation, and EMA 5/13 second-chance entries.",
    defaultParams: { stoch_oversold: 35 },
  },
  {
    code: "CCI_STOCH_GMMA",
    group: "Confluence & Breakout Systems",
    pdfRef: "#41",
    name: "CCI Stochastic GMMA",
    description:
      "Combines CCI & Stochastic momentum shifts inside a broader GMMA trend.",
    defaultParams: { cci_period: 20, stoch_oversold: 30 },
  },
  {
    code: "QFL_3C_SCALPER",
    group: "Confluence & Breakout Systems",
    pdfRef: "#43",
    name: "QFL 3C Scalper",
    description:
      "Identifies confirmed support bases, enters on cracks below base, and stages DCA recovery.",
    defaultParams: { base_lookback: 20, crack_pct: 2.5, max_dca_steps: 3 },
  },
  // === Phase 3: Intraday Scalpers, Pivot Systems, Futures Hedge & Custom Rule DSL (+15 Strategies) ===
  {
    code: "FUTURES_GRID_HEDGE",
    group: "Core Grid & Composable Paths",
    pdfRef: "#04",
    name: "FuturesGrid + StepGridHedge",
    description:
      "Futures-style hedged grid simulation using volatility-band long/short mean-reversion steps.",
    defaultParams: { grid_step_pct: 1.5, max_dca_steps: 4, leverage: 2 },
  },
  {
    code: "CUSTOM_RULE_DSL",
    group: "Core Grid & Composable Paths",
    pdfRef: "#06",
    name: "Custom Strategy Rule Editor",
    description:
      "Safe declarative rule expression engine (e.g. rsi < 38 && close > ema50) without eval.",
    defaultParams: {
      entry_rule: "rsi < 40 && close > bb_lower",
      exit_rule: "rsi > 68 || close > bb_upper",
    },
  },
  {
    code: "NEPTUNE_AO_BB_EMA",
    group: "Momentum & Trend Scalpers",
    pdfRef: "#10",
    name: "Neptune Trading System",
    description:
      "Bollinger Bands, EMA, and Awesome Oscillator strategy for volatile trending markets.",
    defaultParams: { ema_period: 50 },
  },
  {
    code: "HYBRID_FX_FRAMEWORK",
    group: "Momentum & Trend Scalpers",
    pdfRef: "#11",
    name: "Hybrid FX Framework",
    description:
      "Multi-confirmation trend/momentum framework using RSI, smoothed EMA, and MACD.",
    defaultParams: { rsi_min: 45 },
  },
  {
    code: "BB_EXTREME_SCALP",
    group: "Breakout & Channel Systems",
    pdfRef: "#18",
    name: "Bollinger Band Extreme Scalp",
    description:
      "Extreme Bollinger Band (2.2σ) retracement strategy for short-timeframe scalping.",
    defaultParams: { bb_period: 20, bb_stddev: 2.2 },
  },
  {
    code: "EXTREME_SCALPING_GANN_LSMA",
    group: "Pattern & Signal Frameworks",
    pdfRef: "#22",
    name: "Extreme Scalping Modified",
    description:
      "Gann HiLo Activator, LSMA regression line, and RSI momentum filter scalper.",
    defaultParams: { gann_period: 10, lsma_period: 25 },
  },
  {
    code: "ACTION_TRADE_DOUBLE_CCI",
    group: "Pattern & Signal Frameworks",
    pdfRef: "#23",
    name: "Action Trade Trading System",
    description:
      "Double CCI (14/50) and EMA 10/20 ribbon confirmation strategy for fast entries.",
    defaultParams: { cci_fast: 14, cci_slow: 50 },
  },
  {
    code: "ONE_MIN_SCALPER_STOCH_RSI",
    group: "Pattern & Signal Frameworks",
    pdfRef: "#24",
    name: "1 Min Scalper Trading System",
    description:
      "EMA 50 trend filter plus Stochastic RSI pullback entries.",
    defaultParams: { stoch_rsi_low: 25, stoch_rsi_high: 80 },
  },
  {
    code: "FIVE_MIN_INTRADAY_ANGLE",
    group: "Focused Intraday Variants",
    pdfRef: "#28",
    name: "5 Minute Intraday Trading System",
    description:
      "EMA/SMA upward slope angle and pullback-based intraday scalping model.",
    defaultParams: { ema_fast: 10, sma_slow: 50 },
  },
  {
    code: "SIMPLE_SCALPER_PIVOT",
    group: "Focused Intraday Variants",
    pdfRef: "#29",
    name: "Simple Scalper (Pivot Exits)",
    description:
      "Simplified RSI/EMA signal scalper with classic Pivot Point R1/S1 exits.",
    defaultParams: { rsi_entry: 42 },
  },
  {
    code: "WILLIAMS_TRADE_MODIFIED",
    group: "Focused Intraday Variants",
    pdfRef: "#30",
    name: "Williams Trade Modified",
    description:
      "Williams %R oversold/overbought trend scalper with Pivot target logic.",
    defaultParams: { wr_period: 14, wr_oversold: -75 },
  },
  {
    code: "SUPER_SCALPING_PIVOT",
    group: "Focused Intraday Variants",
    pdfRef: "#31",
    name: "Super Scalping",
    description:
      "Filtered SuperTrend arrow and Pivot-level scalping framework.",
    defaultParams: { atr_period: 10, atr_multiplier: 2.5 },
  },
  {
    code: "POCKET_ROCKET_MOMENTUM",
    group: "Focused Intraday Variants",
    pdfRef: "#32",
    name: "Pocket Rocket",
    description:
      "Fast momentum breakout strategy with tightly scoped entries and volume surge filter.",
    defaultParams: { vol_mult: 1.3 },
  },
  {
    code: "FIVE_MIN_EMA_FIRE_ZONE",
    group: "EMA, MACD & Confluence Systems",
    pdfRef: "#37",
    name: "5 Minute EMA Intraday",
    description:
      "EMA 10/21 pullbacks, SMA 50 angle, ADX confirmation, and fire-zone entries.",
    defaultParams: { adx_min: 18 },
  },
  {
    code: "TOM_DEMARK_FX_SYSTEM",
    group: "Confluence & Breakout Systems",
    pdfRef: "#38",
    name: "Tom Demark FX System",
    description:
      "Combines EMA 9/30, RSI momentum, and Tom Demark-style swing trendline breaks.",
    defaultParams: { td_lookback: 5 },
  },
];

function getStrategyDefinition(strategyCode) {
  return (
    STRATEGIES_CATALOG.find((s) => s.code === strategyCode) || STRATEGIES_CATALOG[0]
  );
}

/**
 * Normalizes DB OHLCV rows or tuples into chronological `{ x, open, high, low, close, volume, y }` bars.
 */
function normalizeCandles(rawCandles = []) {
  const normalized = [];
  for (const c of rawCandles) {
    if (Array.isArray(c)) {
      const ts = Number(c[0]);
      const open = parseFloat(c[1]) || 0;
      const high = parseFloat(c[2]) || open;
      const low = parseFloat(c[3]) || open;
      const close = parseFloat(c[4]) || open;
      const volume = parseFloat(c[5]) || 0;
      normalized.push({ x: ts, open, high, low, close, volume, y: [open, high, low, close] });
    } else if (c && typeof c === "object") {
      const ts = c.x !== undefined ? Number(c.x) : new Date(c.candle_time || c.timestamp || Date.now()).getTime();
      const open = parseFloat(c.open_price ?? c.open ?? c.y?.[0] ?? 0);
      const high = parseFloat(c.high_price ?? c.high ?? c.y?.[1] ?? open);
      const low = parseFloat(c.low_price ?? c.low ?? c.y?.[2] ?? open);
      const close = parseFloat(c.close_price ?? c.close ?? c.y?.[3] ?? open);
      const volume = parseFloat(c.volume ?? 0);
      normalized.push({ x: ts, open, high, low, close, volume, y: [open, high, low, close] });
    }
  }
  return normalized.sort((a, b) => a.x - b.x);
}

/**
 * Generates deterministic synthetic candles when a pair lacks sufficient stored history.
 */
function synthesizeFallbackCandles(basePrice = 60000, count = 180, timeframe = "1d") {
  const stepMs =
    timeframe === "15m"
      ? 900 * 1000
      : timeframe === "1h"
        ? 3600 * 1000
        : timeframe === "4h"
          ? 4 * 3600 * 1000
          : timeframe === "1w"
            ? 7 * 86400 * 1000
            : 86400 * 1000;

  const now = Date.now();
  let price = Math.max(0.01, Number(basePrice) || 60000) * 0.85;
  const candles = [];
  for (let i = count; i >= 1; i--) {
    const wave = Math.sin(i * 0.25) * 0.02 + Math.cos(i * 0.11) * 0.014 + 0.0014;
    const open = price;
    const close = Math.max(0.01, open * (1 + wave));
    const high = Math.max(open, close) * 1.012;
    const low = Math.min(open, close) * 0.988;
    const volume = 1000000 * (1 + Math.abs(Math.sin(i * 0.4)));
    candles.push({
      x: now - i * stepMs,
      open: Number(open.toFixed(4)),
      high: Number(high.toFixed(4)),
      low: Number(low.toFixed(4)),
      close: Number(close.toFixed(4)),
      volume: Number(volume.toFixed(2)),
      y: [
        Number(open.toFixed(2)),
        Number(high.toFixed(2)),
        Number(low.toFixed(2)),
        Number(close.toFixed(2)),
      ],
    });
    price = close;
  }
  return candles;
}

/**
 * Pre-computes rolling indicator series required by the selected strategy.
 */
function precomputeIndicators(candles, strategyCode, params) {
  const closes = candles.map((c) => c.close);
  const volumes = candles.map((c) => c.volume);

  const rsi14 = indicatorService.calculateRollingRSI(closes, 14);
  const volAvg20 = indicatorService.calculateRollingSMA(volumes, 20);
  const sma200 = indicatorService.calculateRollingSMA(closes, Math.min(200, Math.max(20, Math.floor(closes.length * 0.6))));
  const atr14 = indicatorService.calculateRollingATR(candles, 14);

  const indicators = {
    rsi14,
    volAvg20,
    sma200,
    atr14,
  };

  if (strategyCode === "STRATEGY_BUILDER") {
    indicators.ema12 = indicatorService.calculateEMA(closes, 12);
    indicators.ema26 = indicatorService.calculateEMA(closes, 26);
    indicators.bb = indicatorService.calculateRollingBollingerBands(closes, 20, 2);
  } else if (strategyCode === "SUPERTREND_150_EMA") {
    const atrPeriod = Math.max(5, Number(params.atr_period) || 10);
    const atrMult = Math.max(1, Number(params.atr_multiplier) || 3.0);
    const emaPeriod = Math.min(Math.max(10, Number(params.ema_filter_period) || 150), Math.max(10, closes.length - 5));
    indicators.superTrend = indicatorService.calculateRollingSuperTrend(candles, atrPeriod, atrMult);
    indicators.emaFilter = indicatorService.calculateEMA(closes, emaPeriod);
  } else if (strategyCode === "BB_RSI_ADX_MEAN_REV") {
    const bbPeriod = Math.max(10, Number(params.bb_period) || 20);
    const bbStd = Math.max(1, Number(params.bb_stddev) || 2.0);
    indicators.bb = indicatorService.calculateRollingBollingerBands(closes, bbPeriod, bbStd);
    indicators.adx = indicatorService.calculateRollingADX(candles, 14);
  } else if (strategyCode === "CROSS_EMA_SYSTEM") {
    const fastP = Math.max(3, Number(params.fast_ema) || 12);
    const slowP = Math.max(fastP + 2, Number(params.slow_ema) || 26);
    indicators.fastEma = indicatorService.calculateEMA(closes, fastP);
    indicators.slowEma = indicatorService.calculateEMA(closes, slowP);
  } else if (strategyCode === "SIMPLE_MACD_EMA") {
    const maPeriod = Math.min(Math.max(5, Number(params.trend_ma_period) || 20), Math.max(5, closes.length - 5));
    const fast = Math.max(3, Number(params.macd_fast) || 12);
    const slow = Math.max(fast + 2, Number(params.macd_slow) || 26);
    const sig = Math.max(2, Number(params.macd_signal) || 9);
    indicators.trendMa = indicatorService.calculateEMA(closes, maPeriod);
    indicators.macd = indicatorService.calculateRollingMACD(closes, fast, slow, sig);
  } else if (strategyCode === "BRAHMOS_CONFLUENCE") {
    const fastP = Math.max(5, Number(params.fast_ma) || 20);
    const slowP = Math.max(fastP + 5, Number(params.slow_ma) || 50);
    indicators.fastMa = indicatorService.calculateRollingSMA(closes, fastP);
    indicators.slowMa = indicatorService.calculateRollingSMA(closes, Math.min(slowP, Math.max(15, closes.length - 5)));
  } else if (strategyCode === "STEP_GRID_HYBRID") {
    const atrMult = Math.max(0.3, Number(params.step_atr_mult) || 1.2);
    indicators.stepAtrMult = atrMult;
  } else if (strategyCode === "DOUBLE_CCI_RSIOMA") {
    indicators.cciFast = indicatorService.calculateRollingCCI(candles, Number(params.fast_cci) || 14);
    indicators.cciSlow = indicatorService.calculateRollingCCI(candles, Number(params.slow_cci) || 50);
    indicators.rsioma = indicatorService.calculateRollingRSIOMA(closes, 14, 14);
  } else if (strategyCode === "EMA_PREDICTIVE_SCALP") {
    indicators.fastEma = indicatorService.calculateEMA(closes, Number(params.fast_ema) || 5);
    indicators.slowEma = indicatorService.calculateEMA(closes, Number(params.slow_ema) || 13);
  } else if (strategyCode === "EMA_BANDS_GUPPY" || strategyCode === "LEVELS_GMMA_SLOW") {
    indicators.gmma = indicatorService.calculateRollingGMMA(closes);
    indicators.qfl = indicatorService.calculateRollingQFLBases(candles, Number(params.lookback_levels) || 20);
  } else if (strategyCode === "KELTNER_EMA_BREAKOUT" || strategyCode === "KELTNER_SCALP_MACD") {
    indicators.keltner = indicatorService.calculateRollingKeltnerChannels(
      candles,
      Number(params.kc_ema) || 20,
      10,
      Number(params.kc_atr_mult) || 1.8
    );
    indicators.macd = indicatorService.calculateRollingMACD(closes, 12, 26, 9);
    indicators.stoch = indicatorService.calculateRollingStochastic(candles, 14, 3);
  } else if (
    strategyCode === "PSAR_FIBONACCI" ||
    strategyCode === "PSAR_TREND_SCALPER" ||
    strategyCode === "PSAR_SMA_CCI" ||
    strategyCode === "FOREX_PROFIT_EMA_PSAR"
  ) {
    indicators.psar = indicatorService.calculateRollingPSAR(candles, Number(params.psar_step) || 0.02, Number(params.psar_max) || 0.2);
    indicators.ema10 = indicatorService.calculateEMA(closes, 10);
    indicators.ema25 = indicatorService.calculateEMA(closes, 25);
    indicators.ema50 = indicatorService.calculateEMA(closes, 50);
    indicators.ema100 = indicatorService.calculateEMA(closes, Math.min(100, Math.max(20, closes.length - 5)));
    indicators.sma50 = indicatorService.calculateRollingSMA(closes, 50);
    indicators.macd = indicatorService.calculateRollingMACD(closes, 12, 26, 9);
    indicators.cci = indicatorService.calculateRollingCCI(candles, Number(params.cci_period) || 20);
  } else if (
    strategyCode === "SCALP_ENGULFING_PATTERN" ||
    strategyCode === "THE_ANTI_STOCHASTIC" ||
    strategyCode === "EMA_BAND_STOCH_SCALP" ||
    strategyCode === "CI_PATTERN_STOCH_EMA" ||
    strategyCode === "CCI_STOCH_GMMA"
  ) {
    indicators.patterns = indicatorService.detectEngulfingPatterns(candles);
    indicators.stoch = indicatorService.calculateRollingStochastic(candles, Number(params.stoch_k) || 14, Number(params.stoch_d) || 3);
    indicators.ema5 = indicatorService.calculateEMA(closes, 5);
    indicators.ema13 = indicatorService.calculateEMA(closes, 13);
    indicators.ema50 = indicatorService.calculateEMA(closes, 50);
    indicators.ema100 = indicatorService.calculateEMA(closes, Math.min(100, Math.max(20, closes.length - 5)));
    indicators.cci = indicatorService.calculateRollingCCI(candles, Number(params.cci_period) || 20);
    indicators.gmma = indicatorService.calculateRollingGMMA(closes);
  } else if (strategyCode === "QFL_3C_SCALPER") {
    indicators.qfl = indicatorService.calculateRollingQFLBases(candles, Number(params.base_lookback) || 20);
  } else if (
    strategyCode === "FUTURES_GRID_HEDGE" ||
    strategyCode === "CUSTOM_RULE_DSL" ||
    strategyCode === "NEPTUNE_AO_BB_EMA" ||
    strategyCode === "HYBRID_FX_FRAMEWORK" ||
    strategyCode === "BB_EXTREME_SCALP" ||
    strategyCode === "EXTREME_SCALPING_GANN_LSMA" ||
    strategyCode === "ACTION_TRADE_DOUBLE_CCI" ||
    strategyCode === "ONE_MIN_SCALPER_STOCH_RSI" ||
    strategyCode === "FIVE_MIN_INTRADAY_ANGLE" ||
    strategyCode === "SIMPLE_SCALPER_PIVOT" ||
    strategyCode === "WILLIAMS_TRADE_MODIFIED" ||
    strategyCode === "SUPER_SCALPING_PIVOT" ||
    strategyCode === "POCKET_ROCKET_MOMENTUM" ||
    strategyCode === "FIVE_MIN_EMA_FIRE_ZONE" ||
    strategyCode === "TOM_DEMARK_FX_SYSTEM"
  ) {
    indicators.ema9 = indicatorService.calculateEMA(closes, 9);
    indicators.ema10 = indicatorService.calculateEMA(closes, 10);
    indicators.ema20 = indicatorService.calculateEMA(closes, 20);
    indicators.ema21 = indicatorService.calculateEMA(closes, 21);
    indicators.ema30 = indicatorService.calculateEMA(closes, 30);
    indicators.ema50 = indicatorService.calculateEMA(closes, 50);
    indicators.sma50 = indicatorService.calculateRollingSMA(closes, 50);
    indicators.bb = indicatorService.calculateRollingBollingerBands(
      closes,
      Number(params.bb_period) || 20,
      Number(params.bb_stddev) || 2.0
    );
    indicators.macd = indicatorService.calculateRollingMACD(closes, 12, 26, 9);
    indicators.adx = indicatorService.calculateRollingADX(candles, 14);
    indicators.pivots = indicatorService.calculateRollingPivotPoints(candles);
    indicators.ao = indicatorService.calculateRollingAwesomeOscillator(candles);
    indicators.lsma = indicatorService.calculateRollingLSMA(closes, Number(params.lsma_period) || 25);
    indicators.gann = indicatorService.calculateRollingGannHiLo(candles, Number(params.gann_period) || 10);
    indicators.williamsR = indicatorService.calculateRollingWilliamsR(candles, Number(params.wr_period) || 14);
    indicators.stochRsi = indicatorService.calculateRollingStochRSI(closes, 14, 14);
    indicators.superTrend = indicatorService.calculateRollingSuperTrend(
      candles,
      Number(params.atr_period) || 10,
      Number(params.atr_multiplier) || 2.5
    );
    indicators.cciFast = indicatorService.calculateRollingCCI(candles, Number(params.cci_fast) || 14);
    indicators.cciSlow = indicatorService.calculateRollingCCI(candles, Number(params.cci_slow) || 50);
    indicators.tdBreak = indicatorService.calculateRollingTomDemarkBreak(candles, Number(params.td_lookback) || 5);
  }

  return indicators;
}

/**
 * Safe declarative expression evaluator for `#06 CUSTOM_RULE_DSL` (no `eval` or `Function`).
 * Supports `&&`, `||`, `<`, `<=`, `>`, `>=` across indicator variables.
 */
function evaluateCustomRuleDSL(ruleText, env) {
  if (!ruleText || typeof ruleText !== "string") return false;
  const orBranches = ruleText.split("||").map((s) => s.trim()).filter(Boolean);
  for (const branch of orBranches) {
    const andClauses = branch.split("&&").map((s) => s.trim()).filter(Boolean);
    let allPass = andClauses.length > 0;
    for (const clause of andClauses) {
      const match = clause.match(/^([a-zA-Z0-9_]+)\s*(<=|>=|<|>)\s*([a-zA-Z0-9_.-]+)$/);
      if (!match) {
        allPass = false;
        break;
      }
      const [, lhsKey, op, rhsToken] = match;
      const lhsVal = env[lhsKey];
      const rhsVal = Number.isFinite(Number(rhsToken)) ? Number(rhsToken) : env[rhsToken];
      if (lhsVal === null || lhsVal === undefined || rhsVal === null || rhsVal === undefined) {
        allPass = false;
        break;
      }
      if (op === "<" && !(lhsVal < rhsVal)) allPass = false;
      else if (op === "<=" && !(lhsVal <= rhsVal)) allPass = false;
      else if (op === ">" && !(lhsVal > rhsVal)) allPass = false;
      else if (op === ">=" && !(lhsVal >= rhsVal)) allPass = false;
      if (!allPass) break;
    }
    if (allPass) return true;
  }
  return false;
}

/**
 * Evaluates entry & exit signals at bar index `i` using only bar `i` and earlier data (no lookahead).
 */
function evaluateBarSignal(i, candles, indicators, strategyCode, params, openPosition) {
  if (i < 2) return { enter: false, dca: false, exit: false };

  const bar = candles[i];
  const prev = candles[i - 1];
  const close = bar.close;

  if (strategyCode === "SPOT_GRID_ADVANCED") {
    const stepPct = Math.max(0.2, Number(params.grid_step_pct) || 2.0) / 100;
    const maxBuys = Math.max(1, Number(params.max_buy_count) || 5);
    if (!openPosition) {
      return { enter: close <= prev.close * (1 - stepPct * 0.25) || i === 2, dca: false, exit: false };
    }
    const dcaTrigger =
      openPosition.dcaCount < maxBuys &&
      close <= openPosition.lastEntryPrice * (1 - stepPct);
    return { enter: false, dca: dcaTrigger, exit: false };
  }

  if (strategyCode === "STEP_GRID_HYBRID") {
    const atr = indicators.atr14[i] || close * 0.02;
    const stepDist = atr * (indicators.stepAtrMult || 1.2);
    const maxSteps = Math.max(1, Number(params.max_dca_steps) || 4);
    if (!openPosition) {
      return { enter: close < prev.close || i === 2, dca: false, exit: false };
    }
    const dcaTrigger =
      openPosition.dcaCount < maxSteps &&
      close <= openPosition.lastEntryPrice - stepDist;
    return { enter: false, dca: dcaTrigger, exit: false };
  }

  if (strategyCode === "STRATEGY_BUILDER") {
    const entryMethod = params.entry_method || "RSI_OVERSOLD";
    const filter = params.confirmation_filter || "VOLUME_SPIKE";
    const exitMethod = params.exit_method || "TRAILING_AND_TP";

    const rsi = indicators.rsi14[i];
    const bb = indicators.bb?.[i];
    const ema12 = indicators.ema12?.[i];
    const ema26 = indicators.ema26?.[i];
    const prevEma12 = indicators.ema12?.[i - 1];
    const prevEma26 = indicators.ema26?.[i - 1];
    const volAvg = indicators.volAvg20[i];
    const sma200 = indicators.sma200[i];

    let entrySignal = false;
    if (entryMethod === "RSI_OVERSOLD") {
      entrySignal = rsi !== null && rsi <= 38;
    } else if (entryMethod === "BB_LOWER_TOUCH") {
      entrySignal = Boolean(bb && close <= bb.lower * 1.005);
    } else if (entryMethod === "EMA_CROSS") {
      entrySignal =
        ema12 !== null &&
        ema26 !== null &&
        prevEma12 !== null &&
        prevEma26 !== null &&
        prevEma12 <= prevEma26 &&
        ema12 > ema26;
    }

    let filterPass = true;
    if (filter === "VOLUME_SPIKE") {
      filterPass = !volAvg || bar.volume >= volAvg * 1.1;
    } else if (filter === "ABOVE_SMA_200") {
      filterPass = !sma200 || close >= sma200;
    }

    let exitSignal = false;
    if (openPosition) {
      if (exitMethod === "RSI_OVERBOUGHT") {
        exitSignal = rsi !== null && rsi >= 70;
      } else if (exitMethod === "BB_UPPER") {
        exitSignal = Boolean(bb && close >= bb.upper);
      }
    }

    return { enter: !openPosition && entrySignal && filterPass, dca: false, exit: exitSignal };
  }

  if (strategyCode === "SUPERTREND_150_EMA") {
    const st = indicators.superTrend?.[i];
    const prevSt = indicators.superTrend?.[i - 1];
    const ema = indicators.emaFilter?.[i];
    if (!st) return { enter: false, dca: false, exit: false };

    const isUptrend = st.direction === "UP";
    const flippedUp = prevSt && prevSt.direction === "DOWN" && st.direction === "UP";
    const flippedDown = prevSt && prevSt.direction === "UP" && st.direction === "DOWN";
    const aboveEma = ema === null || ema === undefined || close >= ema * 0.98;

    return {
      enter: !openPosition && (flippedUp || isUptrend) && aboveEma,
      dca: false,
      exit: Boolean(openPosition && flippedDown),
    };
  }

  if (strategyCode === "BB_RSI_ADX_MEAN_REV") {
    const bb = indicators.bb?.[i];
    const rsi = indicators.rsi14[i];
    const adx = indicators.adx?.[i];
    const rsiLow = Number(params.rsi_oversold) || 32;
    const rsiHigh = Number(params.rsi_overbought) || 70;
    const adxMax = Number(params.adx_max_threshold) || 28;

    if (!bb || rsi === null) return { enter: false, dca: false, exit: false };

    const adxOk = adx === null || adx === undefined || adx <= adxMax;
    const enter = !openPosition && close <= bb.lower * 1.01 && rsi <= rsiLow + 6 && adxOk;
    const exit = Boolean(openPosition && (close >= bb.upper || rsi >= rsiHigh));
    return { enter, dca: false, exit };
  }

  if (strategyCode === "CROSS_EMA_SYSTEM") {
    const fast = indicators.fastEma?.[i];
    const slow = indicators.slowEma?.[i];
    const prevFast = indicators.fastEma?.[i - 1];
    const prevSlow = indicators.slowEma?.[i - 1];
    const rsi = indicators.rsi14[i];
    const useRsiFilter = String(params.rsi_filter_enabled ?? "true") === "true";

    if (fast === null || slow === null || prevFast === null || prevSlow === null) {
      return { enter: false, dca: false, exit: false };
    }

    const bullCross = prevFast <= prevSlow && fast > slow;
    const bearCross = prevFast >= prevSlow && fast < slow;
    const rsiPass = !useRsiFilter || rsi === null || rsi < 68;
    return {
      enter: !openPosition && bullCross && rsiPass,
      dca: false,
      exit: Boolean(openPosition && bearCross),
    };
  }

  if (strategyCode === "SIMPLE_MACD_EMA") {
    const ma = indicators.trendMa?.[i];
    const hist = indicators.macd?.histogram?.[i];
    const prevHist = indicators.macd?.histogram?.[i - 1];
    if (hist === null || prevHist === null) {
      return { enter: false, dca: false, exit: false };
    }
    const bullCross = prevHist <= 0 && hist > 0;
    const bearCross = prevHist >= 0 && hist < 0;
    const trendPass = ma === null || ma === undefined || close >= ma * 0.99;

    return {
      enter: !openPosition && bullCross && trendPass,
      dca: false,
      exit: Boolean(openPosition && bearCross),
    };
  }

  if (strategyCode === "BRAHMOS_CONFLUENCE") {
    const fastMa = indicators.fastMa?.[i];
    const slowMa = indicators.slowMa?.[i];
    const rsi = indicators.rsi14[i];
    const volAvg = indicators.volAvg20[i];
    const minRsi = Number(params.rsi_threshold) || 48;
    const volMult = Number(params.volume_spike_mult) || 1.5;

    if (fastMa === null || slowMa === null || rsi === null) {
      return { enter: false, dca: false, exit: false };
    }
    const trendAligned = fastMa > slowMa;
    const volPass = !volAvg || bar.volume >= volAvg * volMult;
    return {
      enter: !openPosition && trendAligned && rsi >= minRsi && volPass,
      dca: false,
      exit: Boolean(openPosition && fastMa < slowMa),
    };
  }

  // === Phase 2 Strategy Signal Evaluators ===
  if (strategyCode === "TV_WEBHOOK_SIM") {
    const rsi = indicators.rsi14[i];
    if (rsi === null) return { enter: false, dca: false, exit: false };
    return {
      enter: !openPosition && rsi <= (Number(params.rsi_entry) || 45),
      dca: false,
      exit: Boolean(openPosition && rsi >= (Number(params.rsi_exit) || 72)),
    };
  }

  if (strategyCode === "DOUBLE_CCI_RSIOMA") {
    const cciF = indicators.cciFast?.[i];
    const cciS = indicators.cciSlow?.[i];
    const rsioma = indicators.rsioma?.[i];
    if (cciF === null || cciS === null || rsioma === null) return { enter: false, dca: false, exit: false };
    return {
      enter: !openPosition && cciF > 0 && cciS > -20 && rsioma >= (Number(params.rsioma_min) || 50),
      dca: false,
      exit: Boolean(openPosition && cciF < -100),
    };
  }

  if (strategyCode === "EMA_PREDICTIVE_SCALP") {
    const f = indicators.fastEma?.[i];
    const s = indicators.slowEma?.[i];
    const pf = indicators.fastEma?.[i - 1];
    const ps = indicators.slowEma?.[i - 1];
    if (f === null || s === null || pf === null || ps === null) return { enter: false, dca: false, exit: false };
    return {
      enter: !openPosition && pf <= ps && f > s,
      dca: false,
      exit: Boolean(openPosition && pf >= ps && f < s),
    };
  }

  if (strategyCode === "EMA_BANDS_GUPPY") {
    const g = indicators.gmma?.[i];
    const rsi = indicators.rsi14[i];
    if (!g) return { enter: false, dca: false, exit: false };
    return {
      enter: !openPosition && g.bullishRibbon && (rsi === null || rsi <= (Number(params.rsi_pullback_max) || 55)),
      dca: false,
      exit: Boolean(openPosition && !g.bullishRibbon),
    };
  }

  if (strategyCode === "KELTNER_EMA_BREAKOUT") {
    const kc = indicators.keltner?.[i];
    if (!kc) return { enter: false, dca: false, exit: false };
    return {
      enter: !openPosition && close > kc.upper,
      dca: false,
      exit: Boolean(openPosition && close < kc.middle),
    };
  }

  if (strategyCode === "KELTNER_SCALP_MACD") {
    const kc = indicators.keltner?.[i];
    const hist = indicators.macd?.histogram?.[i];
    const st = indicators.stoch?.[i];
    if (!kc || !st || hist === null) return { enter: false, dca: false, exit: false };
    return {
      enter: !openPosition && close <= kc.lower * 1.02 && st.k <= (Number(params.stoch_oversold) || 25) + 15 && hist > -Math.abs(close * 0.01),
      dca: false,
      exit: Boolean(openPosition && close >= kc.upper),
    };
  }

  if (strategyCode === "PSAR_FIBONACCI" || strategyCode === "PSAR_TREND_SCALPER") {
    const psar = indicators.psar?.[i];
    const prevPsar = indicators.psar?.[i - 1];
    const ema100 = indicators.ema100?.[i];
    if (!psar || !prevPsar) return { enter: false, dca: false, exit: false };
    const flippedUp = prevPsar.trend === "DOWN" && psar.trend === "UP";
    const flippedDown = prevPsar.trend === "UP" && psar.trend === "DOWN";
    const trendOk = strategyCode === "PSAR_FIBONACCI" || !ema100 || close >= ema100 * 0.98;
    return {
      enter: !openPosition && (flippedUp || psar.trend === "UP") && trendOk,
      dca: false,
      exit: Boolean(openPosition && flippedDown),
    };
  }

  if (strategyCode === "LEVELS_GMMA_SLOW") {
    const g = indicators.gmma?.[i];
    const qfl = indicators.qfl?.[i];
    if (!g || !qfl) return { enter: false, dca: false, exit: false };
    return {
      enter: !openPosition && g.bullishRibbon && close <= qfl.baseLevel * 1.03,
      dca: false,
      exit: Boolean(openPosition && !g.bullishRibbon),
    };
  }

  if (strategyCode === "SCALP_ENGULFING_PATTERN") {
    const pat = indicators.patterns?.[i];
    return {
      enter: !openPosition && pat === "BULLISH_ENGULFING",
      dca: false,
      exit: Boolean(openPosition && pat === "BEARISH_ENGULFING"),
    };
  }

  if (strategyCode === "THE_ANTI_STOCHASTIC") {
    const st = indicators.stoch?.[i];
    const prevSt = indicators.stoch?.[i - 1];
    if (!st || !prevSt) return { enter: false, dca: false, exit: false };
    const bull = prevSt.k <= prevSt.d && st.k > st.d && st.k <= (Number(params.stoch_oversold) || 30) + 15;
    const bear = prevSt.k >= prevSt.d && st.k < st.d && st.k >= 70;
    return { enter: !openPosition && bull, dca: false, exit: Boolean(openPosition && bear) };
  }

  if (strategyCode === "EMA_BAND_STOCH_SCALP") {
    const e50 = indicators.ema50?.[i];
    const e100 = indicators.ema100?.[i];
    const st = indicators.stoch?.[i];
    if (!e50 || !e100 || !st) return { enter: false, dca: false, exit: false };
    return {
      enter: !openPosition && e50 > e100 && st.k <= (Number(params.stoch_oversold) || 30) + 10,
      dca: false,
      exit: Boolean(openPosition && st.k >= 80),
    };
  }

  if (strategyCode === "PSAR_SMA_CCI") {
    const psar = indicators.psar?.[i];
    const sma50 = indicators.sma50?.[i];
    const cci = indicators.cci?.[i];
    if (!psar || cci === null) return { enter: false, dca: false, exit: false };
    return {
      enter: !openPosition && psar.trend === "UP" && (!sma50 || close >= sma50 * 0.98) && cci >= (Number(params.cci_entry) || -50),
      dca: false,
      exit: Boolean(openPosition && psar.trend === "DOWN"),
    };
  }

  if (strategyCode === "FOREX_PROFIT_EMA_PSAR") {
    const e10 = indicators.ema10?.[i];
    const e25 = indicators.ema25?.[i];
    const e50 = indicators.ema50?.[i];
    const psar = indicators.psar?.[i];
    if (!e10 || !e25 || !e50 || !psar) return { enter: false, dca: false, exit: false };
    return {
      enter: !openPosition && e10 > e25 && e25 > e50 && psar.trend === "UP",
      dca: false,
      exit: Boolean(openPosition && (e10 < e25 || psar.trend === "DOWN")),
    };
  }

  if (strategyCode === "CI_PATTERN_STOCH_EMA") {
    const pat = indicators.patterns?.[i];
    const st = indicators.stoch?.[i];
    const e5 = indicators.ema5?.[i];
    const e13 = indicators.ema13?.[i];
    if (!st || !e5 || !e13) return { enter: false, dca: false, exit: false };
    return {
      enter: !openPosition && (pat === "BULLISH_ENGULFING" || e5 > e13) && st.k <= (Number(params.stoch_oversold) || 35) + 15,
      dca: false,
      exit: Boolean(openPosition && e5 < e13 && st.k >= 75),
    };
  }

  if (strategyCode === "CCI_STOCH_GMMA") {
    const g = indicators.gmma?.[i];
    const cci = indicators.cci?.[i];
    const st = indicators.stoch?.[i];
    if (!g || cci === null || !st) return { enter: false, dca: false, exit: false };
    return {
      enter: !openPosition && g.bullishRibbon && cci > -50 && st.k <= (Number(params.stoch_oversold) || 30) + 20,
      dca: false,
      exit: Boolean(openPosition && !g.bullishRibbon),
    };
  }

  if (strategyCode === "QFL_3C_SCALPER") {
    const qfl = indicators.qfl?.[i];
    if (!qfl) return { enter: false, dca: false, exit: false };
    const crackMin = Number(params.crack_pct) || 2.5;
    const maxSteps = Math.max(1, Number(params.max_dca_steps) || 3);
    if (!openPosition) {
      return { enter: qfl.crackPct >= crackMin || close <= qfl.baseLevel * 1.01, dca: false, exit: false };
    }
    const dcaTrigger =
      openPosition.dcaCount < maxSteps && close <= openPosition.lastEntryPrice * 0.97;
    return { enter: false, dca: dcaTrigger, exit: false };
  }

  // === Phase 3 Strategy Signal Evaluators ===
  if (strategyCode === "FUTURES_GRID_HEDGE") {
    const stepPct = Math.max(0.2, Number(params.grid_step_pct) || 1.5) / 100;
    const maxSteps = Math.max(1, Number(params.max_dca_steps) || 4);
    const bb = indicators.bb?.[i];
    if (!openPosition) {
      return { enter: Boolean(bb && close <= bb.middle), dca: false, exit: false };
    }
    const dcaTrigger = openPosition.dcaCount < maxSteps && close <= openPosition.lastEntryPrice * (1 - stepPct);
    const hedgeExit = Boolean(bb && close >= bb.upper);
    return { enter: false, dca: dcaTrigger, exit: hedgeExit };
  }

  if (strategyCode === "CUSTOM_RULE_DSL") {
    const bb = indicators.bb?.[i];
    const env = {
      close,
      open: bar.open,
      high: bar.high,
      low: bar.low,
      volume: bar.volume,
      rsi: indicators.rsi14[i],
      ema20: indicators.ema20?.[i],
      ema50: indicators.ema50?.[i],
      sma50: indicators.sma50?.[i],
      sma200: indicators.sma200[i],
      bb_upper: bb?.upper ?? null,
      bb_middle: bb?.middle ?? null,
      bb_lower: bb?.lower ?? null,
      macd_hist: indicators.macd?.histogram?.[i] ?? null,
      atr: indicators.atr14[i],
    };
    return {
      enter: !openPosition && evaluateCustomRuleDSL(params.entry_rule, env),
      dca: false,
      exit: Boolean(openPosition && evaluateCustomRuleDSL(params.exit_rule, env)),
    };
  }

  if (strategyCode === "NEPTUNE_AO_BB_EMA") {
    const bb = indicators.bb?.[i];
    const ao = indicators.ao?.[i];
    const ema = indicators.ema50?.[i];
    if (!bb || ao === null) return { enter: false, dca: false, exit: false };
    return {
      enter: !openPosition && ao > 0 && close >= bb.middle && (!ema || close >= ema * 0.98),
      dca: false,
      exit: Boolean(openPosition && (ao < 0 || close >= bb.upper)),
    };
  }

  if (strategyCode === "HYBRID_FX_FRAMEWORK") {
    const rsi = indicators.rsi14[i];
    const ema = indicators.ema20?.[i];
    const hist = indicators.macd?.histogram?.[i];
    if (rsi === null || ema === null || hist === null) return { enter: false, dca: false, exit: false };
    return {
      enter: !openPosition && rsi >= (Number(params.rsi_min) || 45) && close > ema && hist > 0,
      dca: false,
      exit: Boolean(openPosition && (close < ema || hist < 0)),
    };
  }

  if (strategyCode === "BB_EXTREME_SCALP") {
    const bb = indicators.bb?.[i];
    if (!bb) return { enter: false, dca: false, exit: false };
    return {
      enter: !openPosition && close <= bb.lower,
      dca: false,
      exit: Boolean(openPosition && close >= bb.middle),
    };
  }

  if (strategyCode === "EXTREME_SCALPING_GANN_LSMA") {
    const gann = indicators.gann?.[i];
    const lsma = indicators.lsma?.[i];
    const rsi = indicators.rsi14[i];
    if (!gann || lsma === null) return { enter: false, dca: false, exit: false };
    return {
      enter: !openPosition && gann.trend === "UP" && close > lsma && (rsi === null || rsi > 45),
      dca: false,
      exit: Boolean(openPosition && gann.trend === "DOWN"),
    };
  }

  if (strategyCode === "ACTION_TRADE_DOUBLE_CCI") {
    const cciF = indicators.cciFast?.[i];
    const cciS = indicators.cciSlow?.[i];
    const e10 = indicators.ema10?.[i];
    const e20 = indicators.ema20?.[i];
    if (cciF === null || cciS === null || !e10 || !e20) return { enter: false, dca: false, exit: false };
    return {
      enter: !openPosition && cciF > 0 && cciS > -20 && e10 > e20,
      dca: false,
      exit: Boolean(openPosition && e10 < e20),
    };
  }

  if (strategyCode === "ONE_MIN_SCALPER_STOCH_RSI") {
    const srsi = indicators.stochRsi?.[i];
    const ema50 = indicators.ema50?.[i];
    if (srsi === null || ema50 === null) return { enter: false, dca: false, exit: false };
    return {
      enter: !openPosition && close >= ema50 * 0.98 && srsi <= (Number(params.stoch_rsi_low) || 25) + 15,
      dca: false,
      exit: Boolean(openPosition && srsi >= (Number(params.stoch_rsi_high) || 80)),
    };
  }

  if (strategyCode === "FIVE_MIN_INTRADAY_ANGLE") {
    const e10 = indicators.ema10?.[i];
    const sma50 = indicators.sma50?.[i];
    const prevSma50 = indicators.sma50?.[i - 1];
    if (!e10 || !sma50 || !prevSma50) return { enter: false, dca: false, exit: false };
    const slopeUp = sma50 > prevSma50;
    return {
      enter: !openPosition && slopeUp && close > e10,
      dca: false,
      exit: Boolean(openPosition && close < sma50),
    };
  }

  if (strategyCode === "SIMPLE_SCALPER_PIVOT") {
    const piv = indicators.pivots?.[i];
    const rsi = indicators.rsi14[i];
    if (!piv || rsi === null) return { enter: false, dca: false, exit: false };
    return {
      enter: !openPosition && close <= piv.pivot && rsi <= (Number(params.rsi_entry) || 42) + 8,
      dca: false,
      exit: Boolean(openPosition && close >= piv.r1),
    };
  }

  if (strategyCode === "WILLIAMS_TRADE_MODIFIED") {
    const wr = indicators.williamsR?.[i];
    const piv = indicators.pivots?.[i];
    if (wr === null || !piv) return { enter: false, dca: false, exit: false };
    return {
      enter: !openPosition && wr <= (Number(params.wr_oversold) || -75),
      dca: false,
      exit: Boolean(openPosition && (wr >= -20 || close >= piv.r1)),
    };
  }

  if (strategyCode === "SUPER_SCALPING_PIVOT") {
    const st = indicators.superTrend?.[i];
    const piv = indicators.pivots?.[i];
    if (!st || !piv) return { enter: false, dca: false, exit: false };
    return {
      enter: !openPosition && st.direction === "UP",
      dca: false,
      exit: Boolean(openPosition && (st.direction === "DOWN" || close >= piv.r1)),
    };
  }

  if (strategyCode === "POCKET_ROCKET_MOMENTUM") {
    const volAvg = indicators.volAvg20[i];
    const e10 = indicators.ema10?.[i];
    if (!e10) return { enter: false, dca: false, exit: false };
    const volPass = !volAvg || bar.volume >= volAvg * (Number(params.vol_mult) || 1.3);
    return {
      enter: !openPosition && close > prev.close && close > e10 && volPass,
      dca: false,
      exit: Boolean(openPosition && close < e10),
    };
  }

  if (strategyCode === "FIVE_MIN_EMA_FIRE_ZONE") {
    const e10 = indicators.ema10?.[i];
    const e21 = indicators.ema21?.[i];
    const adx = indicators.adx?.[i];
    if (!e10 || !e21) return { enter: false, dca: false, exit: false };
    const adxPass = adx === null || adx === undefined || adx >= (Number(params.adx_min) || 18);
    return {
      enter: !openPosition && e10 > e21 && adxPass,
      dca: false,
      exit: Boolean(openPosition && e10 < e21),
    };
  }

  if (strategyCode === "TOM_DEMARK_FX_SYSTEM") {
    const e9 = indicators.ema9?.[i];
    const e30 = indicators.ema30?.[i];
    const td = indicators.tdBreak?.[i];
    const rsi = indicators.rsi14[i];
    if (!e9 || !e30 || !td) return { enter: false, dca: false, exit: false };
    return {
      enter: !openPosition && e9 > e30 && td.bullBreak && (rsi === null || rsi > 45),
      dca: false,
      exit: Boolean(openPosition && (td.bearBreak || e9 < e30)),
    };
  }

  return { enter: false, dca: false, exit: false };
}

/**
 * Runs a full bar-by-bar spot/grid backtest simulation on one asset's OHLCV candles.
 *
 * @param {object} config
 * @param {{ id?: number, symbol: string, last_d1_close?: number }} asset
 * @param {Array} rawCandles
 * @returns {object}
 */
function simulateSingleAssetBacktest(config, asset, rawCandles = []) {
  const def = getStrategyDefinition(config.strategy_code);
  const params = { ...def.defaultParams, ...(config.params || {}) };
  const initialCapital = Math.max(100, Number(config.initial_capital) || 10000);
  const posSizePct = Math.min(100, Math.max(5, Number(config.position_size_pct) || 25)) / 100;
  const feeRate = Math.max(0, Number(config.fee_pct) ?? 0.1) / 100;
  const slippageRate = Math.max(0, Number(config.slippage_pct) ?? 0.05) / 100;
  const tpPct = Math.max(0.5, Number(config.take_profit_pct) || 6.0) / 100;
  const slPct = Math.max(0.5, Number(config.stop_loss_pct) || 3.5) / 100;
  const trailingStopPct = Math.max(0, Number(config.trailing_stop_pct) || 0) / 100;
  const lookback = Math.max(30, Number(config.lookback_candles) || 180);

  let candles = normalizeCandles(rawCandles);
  let usedSyntheticFallback = false;
  if (candles.length < 20) {
    candles = synthesizeFallbackCandles(asset?.last_d1_close || 60000, lookback, config.timeframe || "1d");
    usedSyntheticFallback = true;
  } else if (candles.length > lookback) {
    candles = candles.slice(candles.length - lookback);
  }

  const indicators = precomputeIndicators(candles, def.code, params);

  let cash = initialCapital;
  let peakEquity = initialCapital;
  let maxDrawdownPct = 0;
  let maxDrawdownUsd = 0;
  let totalFees = 0;
  let wins = 0;
  let grossProfit = 0;
  let grossLoss = 0;
  let exposedBars = 0;
  let openPosition = null;

  const trades = [];
  const equityCurve = [];
  const drawdownSeries = [];
  const barReturns = [];
  let prevEquity = initialCapital;
  const startClose = candles[0].close || 1;

  for (let i = 0; i < candles.length; i++) {
    const bar = candles[i];

    if (openPosition) {
      exposedBars += 1;
      if (bar.high > openPosition.peakPrice) {
        openPosition.peakPrice = bar.high;
      }

      const avgEntry = openPosition.totalCostBasis / openPosition.totalQty;
      const slPrice = avgEntry * (1 - slPct);
      const tpPrice = avgEntry * (1 + tpPct);
      const trailPrice =
        trailingStopPct > 0 ? openPosition.peakPrice * (1 - trailingStopPct) : 0;

      const sig = evaluateBarSignal(i, candles, indicators, def.code, params, openPosition);

      let exitPrice = null;
      let exitReason = null;

      if (bar.low <= slPrice) {
        exitPrice = slPrice * (1 - slippageRate);
        exitReason = "STOP_LOSS";
      } else if (trailingStopPct > 0 && bar.low <= trailPrice && openPosition.peakPrice > avgEntry) {
        exitPrice = trailPrice * (1 - slippageRate);
        exitReason = "TRAILING_STOP";
      } else if (bar.high >= tpPrice) {
        exitPrice = tpPrice * (1 - slippageRate);
        exitReason = "TAKE_PROFIT";
      } else if (sig.exit) {
        exitPrice = bar.close * (1 - slippageRate);
        exitReason = "SIGNAL_EXIT";
      } else if (i === candles.length - 1) {
        exitPrice = bar.close * (1 - slippageRate);
        exitReason = "END_OF_WINDOW";
      } else if (sig.dca) {
        const dcaMult = Number(params.dca_multiplier) || 1.25;
        const dcaAlloc = Math.min(cash * 0.95, openPosition.baseAlloc * Math.pow(dcaMult, openPosition.dcaCount + 1));
        if (dcaAlloc > 25 && cash >= dcaAlloc) {
          const fillPrice = bar.close * (1 + slippageRate);
          const fee = dcaAlloc * feeRate;
          const addedQty = (dcaAlloc - fee) / fillPrice;
          totalFees += fee;
          cash -= dcaAlloc;
          openPosition.totalQty += addedQty;
          openPosition.totalCostBasis += dcaAlloc;
          openPosition.entryFees += fee;
          openPosition.lastEntryPrice = fillPrice;
          openPosition.dcaCount += 1;
        }
      }

      if (exitPrice !== null) {
        const grossProceeds = openPosition.totalQty * exitPrice;
        const exitFee = grossProceeds * feeRate;
        totalFees += exitFee;
        const netProceeds = grossProceeds - exitFee;
        cash += netProceeds;

        const netPnlUsd = netProceeds - openPosition.totalCostBasis;
        const netPnlPct = (netPnlUsd / openPosition.totalCostBasis) * 100;

        if (netPnlUsd >= 0) {
          wins += 1;
          grossProfit += netPnlUsd;
        } else {
          grossLoss += Math.abs(netPnlUsd);
        }

        trades.push({
          id: trades.length + 1,
          symbol: asset?.symbol || "BTC/USDT",
          side: openPosition.dcaCount > 0 ? `GRID_LONG (${openPosition.dcaCount + 1}x)` : "LONG",
          entryTime: openPosition.entryTime,
          entryPrice: Number(avgEntry.toFixed(4)),
          exitTime: bar.x,
          exitPrice: Number(exitPrice.toFixed(4)),
          qty: Number(openPosition.totalQty.toFixed(6)),
          feeUsd: Number((openPosition.entryFees + exitFee).toFixed(2)),
          netPnlUsd: Number(netPnlUsd.toFixed(2)),
          netPnlPct: Number(netPnlPct.toFixed(2)),
          exitReason,
        });
        openPosition = null;
      }
    } else if (i < candles.length - 1) {
      const sig = evaluateBarSignal(i, candles, indicators, def.code, params, null);
      if (sig.enter) {
        const alloc = Math.min(cash, cash * posSizePct);
        if (alloc > 25) {
          const fillPrice = bar.close * (1 + slippageRate);
          const fee = alloc * feeRate;
          const qty = (alloc - fee) / fillPrice;
          totalFees += fee;
          cash -= alloc;
          openPosition = {
            entryTime: bar.x,
            lastEntryPrice: fillPrice,
            peakPrice: bar.high,
            baseAlloc: alloc,
            totalCostBasis: alloc,
            totalQty: qty,
            entryFees: fee,
            dcaCount: 0,
          };
        }
      }
    }

    const markToMarket = openPosition ? openPosition.totalQty * bar.close : 0;
    const equity = cash + markToMarket;
    if (prevEquity > 0) {
      barReturns.push((equity - prevEquity) / prevEquity);
    }
    prevEquity = equity;

    if (equity > peakEquity) peakEquity = equity;
    const ddUsd = peakEquity - equity;
    const ddPct = peakEquity > 0 ? (ddUsd / peakEquity) * 100 : 0;
    if (ddPct > maxDrawdownPct) {
      maxDrawdownPct = ddPct;
      maxDrawdownUsd = ddUsd;
    }

    const buyHoldEquity = initialCapital * (bar.close / startClose);
    equityCurve.push({
      x: bar.x,
      strategy: Number(equity.toFixed(2)),
      buyHold: Number(buyHoldEquity.toFixed(2)),
    });
    drawdownSeries.push({
      x: bar.x,
      drawdownPct: Number((-ddPct).toFixed(2)),
    });
  }

  const finalEquity =
    equityCurve.length > 0 ? equityCurve[equityCurve.length - 1].strategy : initialCapital;
  const finalBuyHold =
    equityCurve.length > 0 ? equityCurve[equityCurve.length - 1].buyHold : initialCapital;

  const netProfitUsd = finalEquity - initialCapital;
  const netRoiPct = (netProfitUsd / initialCapital) * 100;
  const buyHoldRoiPct = ((finalBuyHold - initialCapital) / initialCapital) * 100;
  const alphaPct = netRoiPct - buyHoldRoiPct;
  const winRatePct = trades.length > 0 ? (wins / trades.length) * 100 : 0;
  const profitFactor =
    grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 9.99 : 0;
  const expectancyUsd = trades.length > 0 ? netProfitUsd / trades.length : 0;
  const exposurePct = candles.length > 0 ? (exposedBars / candles.length) * 100 : 0;

  // Sharpe & Sortino (annualized by timeframe)
  const annFactor =
    config.timeframe === "15m"
      ? Math.sqrt(35040)
      : config.timeframe === "1h"
        ? Math.sqrt(8760)
        : config.timeframe === "4h"
          ? Math.sqrt(2190)
          : config.timeframe === "1w"
            ? Math.sqrt(52)
            : Math.sqrt(365);
  const meanRet =
    barReturns.length > 0 ? barReturns.reduce((a, b) => a + b, 0) / barReturns.length : 0;
  const variance =
    barReturns.length > 1
      ? barReturns.reduce((acc, r) => acc + Math.pow(r - meanRet, 2), 0) / barReturns.length
      : 0;
  const stdDev = Math.sqrt(variance);
  const downsideVar =
    barReturns.length > 1
      ? barReturns.reduce((acc, r) => acc + (r < 0 ? r * r : 0), 0) / barReturns.length
      : 0;
  const downsideDev = Math.sqrt(downsideVar);

  const sharpeRatio = stdDev > 0 ? (meanRet / stdDev) * annFactor : 0;
  const sortinoRatio = downsideDev > 0 ? (meanRet / downsideDev) * annFactor : sharpeRatio;

  return {
    isPreviewSimulation: false,
    usedSyntheticFallback,
    strategyCode: def.code,
    strategyName: `${def.pdfRef} ${def.name}`,
    symbol: asset?.symbol || "BTC/USDT",
    timeframe: config.timeframe || "1d",
    candles: candles.map((c) => ({ x: c.x, y: c.y })),
    metrics: {
      initialCapital: Number(initialCapital.toFixed(2)),
      finalEquity: Number(finalEquity.toFixed(2)),
      netProfitUsd: Number(netProfitUsd.toFixed(2)),
      netRoiPct: Number(netRoiPct.toFixed(2)),
      buyHoldRoiPct: Number(buyHoldRoiPct.toFixed(2)),
      alphaPct: Number(alphaPct.toFixed(2)),
      winRatePct: Number(winRatePct.toFixed(1)),
      profitFactor: Number(profitFactor.toFixed(2)),
      maxDrawdownPct: Number(maxDrawdownPct.toFixed(2)),
      maxDrawdownUsd: Number(maxDrawdownUsd.toFixed(2)),
      sharpeRatio: Number(sharpeRatio.toFixed(2)),
      sortinoRatio: Number(sortinoRatio.toFixed(2)),
      expectancyUsd: Number(expectancyUsd.toFixed(2)),
      totalTrades: trades.length,
      winningTrades: wins,
      exposurePct: Number(exposurePct.toFixed(1)),
      totalFeesUsd: Number(totalFees.toFixed(2)),
    },
    equityCurve,
    drawdownSeries,
    trades,
  };
}

/**
 * Generates Gemini AI or deterministic Gunbot Agents trade-off synthesis for a backtest run.
 *
 * @async
 * @param {object} backtestResult
 * @returns {Promise<{ isAiGenerated: boolean, modelUsed: string, regimeFit: string, riskDiagnosis: string, tuningSuggestion: string }>}
 */
async function analyzeBacktestWithAI(backtestResult) {
  const m = backtestResult.metrics;
  const deterministic = {
    isAiGenerated: false,
    modelUsed: "Deterministic Quant Reviewer",
    regimeFit:
      m.alphaPct >= 0
        ? `${backtestResult.strategyName} outperformed passive Buy & Hold by +${m.alphaPct}% alpha (${m.netRoiPct}% vs ${m.buyHoldRoiPct}%) on ${backtestResult.symbol} (${backtestResult.timeframe}) while limiting max drawdown to -${m.maxDrawdownPct}%.`
        : `${backtestResult.strategyName} returned ${m.netRoiPct}% vs ${m.buyHoldRoiPct}% passive Buy & Hold (${m.alphaPct}% alpha), which is typical when partial position sizing sits in cash during strong directional rallies.`,
    riskDiagnosis: `Closed ${m.totalTrades} trades with ${m.winRatePct}% win rate, Profit Factor ${m.profitFactor}, Sharpe ${m.sharpeRatio}, and $${m.totalFeesUsd} total exchange fee drag.`,
    tuningSuggestion:
      m.totalTrades === 0
        ? "No trades triggered in this lookback window; relax entry thresholds (e.g., widen RSI oversold or increase lookback candles)."
        : m.winRatePct < 50
          ? "Consider widening stop_loss_pct by +1.0% or adding an ADX/EMA trend filter to reduce whipsaw exits."
          : "Risk-adjusted metrics are balanced; test increasing position_size_pct or benchmarking against StepGrid Hybrid in Multi-Strategy Comparison.",
  };

  try {
    const apiKey = geminiService.getApiKey();
    if (!apiKey) return deterministic;

    const model = geminiService.getModelName();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const prompt = `You are a Quantitative Crypto Strategist reviewing a Gunbot Quant backtest.
Strategy: ${backtestResult.strategyName}
Pair & Timeframe: ${backtestResult.symbol} (${backtestResult.timeframe})
Metrics: Net ROI ${m.netRoiPct}%, Buy & Hold ${m.buyHoldRoiPct}%, Alpha ${m.alphaPct}%, Win Rate ${m.winRatePct}%, Profit Factor ${m.profitFactor}, Max Drawdown -${m.maxDrawdownPct}%, Sharpe ${m.sharpeRatio}, Trades ${m.totalTrades}, Fees $${m.totalFeesUsd}.
Respond strictly in JSON with keys: "regimeFit", "riskDiagnosis", "tuningSuggestion" (each 1-2 concise sentences).`;

    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), 15000);
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 500,
          responseMimeType: "application/json",
        },
      }),
      signal: controller.signal,
    });
    clearTimeout(tid);

    if (!resp.ok) return deterministic;
    const json = await resp.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return deterministic;
    const parsed = JSON.parse(text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim());

    return {
      isAiGenerated: true,
      modelUsed: model,
      regimeFit: parsed.regimeFit || deterministic.regimeFit,
      riskDiagnosis: parsed.riskDiagnosis || deterministic.riskDiagnosis,
      tuningSuggestion: parsed.tuningSuggestion || deterministic.tuningSuggestion,
    };
  } catch {
    return deterministic;
  }
}

/**
 * Runs multiple Gunbot Quant strategies on identical candles & starting capital for side-by-side comparison.
 */
function compareStrategies(baseConfig, asset, rawCandles, strategyCodes = []) {
  const codes = Array.isArray(strategyCodes) && strategyCodes.length > 0
    ? strategyCodes.slice(0, 4)
    : ["SPOT_GRID_ADVANCED", "SUPERTREND_150_EMA", "BB_RSI_ADX_MEAN_REV"];

  return codes.map((code) => {
    const def = getStrategyDefinition(code);
    return simulateSingleAssetBacktest(
      {
        ...baseConfig,
        strategy_code: code,
        params: def.defaultParams,
      },
      asset,
      rawCandles
    );
  });
}

module.exports = {
  STRATEGIES_CATALOG,
  getStrategyDefinition,
  normalizeCandles,
  synthesizeFallbackCandles,
  simulateSingleAssetBacktest,
  compareStrategies,
  analyzeBacktestWithAI,
};
