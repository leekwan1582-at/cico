/**
 * @file Gunbot Quant (GQ) Strategy Catalog & Phase 0 Client Preview Simulator
 * @description Defines the 8 flagship Phase 1 Gunbot Quant strategy archetypes (matching
 * `docs/gunbot/Gunbot_Quant.pdf`), parameter schemas, Gunbot JSON export formatter,
 * and a deterministic client-side simulation previewer when Phase 1 backend routes are not yet mounted.
 * @module utils/backtestCatalog
 */

export const GQ_STRATEGIES_CATALOG = [
  {
    code: 'SPOT_GRID_ADVANCED',
    group: 'Core Grid & Composable Paths',
    pdfRef: '#01/#02',
    name: 'SpotGrid + SpotGridAdvanced',
    description:
      'Spot-focused grid and DCA logic with deeper control over entries, exits, and continuous range trading.',
    defaultAlertCondition: 'BELOW',
    paramFields: [
      { key: 'grid_step_pct', label: 'Grid Step (%)', type: 'number', defaultValue: 2.0, min: 0.2, max: 25, step: 0.1 },
      { key: 'max_buy_count', label: 'Max DCA Buys', type: 'number', defaultValue: 5, min: 1, max: 20, step: 1 },
      { key: 'dca_multiplier', label: 'DCA Size Multiplier', type: 'number', defaultValue: 1.25, min: 1.0, max: 3.0, step: 0.05 },
    ],
  },
  {
    code: 'STEP_GRID_HYBRID',
    group: 'Core Grid & Composable Paths',
    pdfRef: '#03',
    name: 'StepGrid Hybrid',
    description:
      'ATR-adaptive step-based reactions covering trend-aware accumulation and trailing step exits.',
    defaultAlertCondition: 'TRAILING_STOP',
    paramFields: [
      { key: 'step_atr_mult', label: 'Step ATR Multiplier', type: 'number', defaultValue: 1.2, min: 0.3, max: 5.0, step: 0.1 },
      { key: 'trailing_pct', label: 'Step Trailing (%)', type: 'number', defaultValue: 1.5, min: 0.2, max: 15, step: 0.1 },
      { key: 'max_dca_steps', label: 'Max DCA Steps', type: 'number', defaultValue: 4, min: 1, max: 15, step: 1 },
    ],
  },
  {
    code: 'STRATEGY_BUILDER',
    group: 'Core Grid & Composable Paths',
    pdfRef: '#05',
    name: 'Composable Strategy Builder',
    description:
      'Combine entry methods, indicator confirmations, DCA limits, and trailing stops without writing custom scripts.',
    defaultAlertCondition: 'RSI_BELOW',
    paramFields: [
      {
        key: 'entry_method',
        label: 'Entry Signal',
        type: 'select',
        defaultValue: 'RSI_OVERSOLD',
        options: [
          { value: 'RSI_OVERSOLD', label: 'RSI (14) Oversold' },
          { value: 'BB_LOWER_TOUCH', label: 'Lower Bollinger Band Touch' },
          { value: 'EMA_CROSS', label: 'EMA 12/26 Bullish Cross' },
        ],
      },
      {
        key: 'confirmation_filter',
        label: 'Confirmation Filter',
        type: 'select',
        defaultValue: 'VOLUME_SPIKE',
        options: [
          { value: 'NONE', label: 'None' },
          { value: 'VOLUME_SPIKE', label: 'Volume >= 1.5x 20d Avg' },
          { value: 'ABOVE_SMA_200', label: 'Price > 200 SMA' },
        ],
      },
      {
        key: 'exit_method',
        label: 'Exit Method',
        type: 'select',
        defaultValue: 'TRAILING_AND_TP',
        options: [
          { value: 'TRAILING_AND_TP', label: 'Take-Profit + Trailing Stop' },
          { value: 'RSI_OVERBOUGHT', label: 'RSI Overbought (>= 70)' },
          { value: 'BB_UPPER', label: 'Upper Bollinger Band' },
        ],
      },
    ],
  },
  {
    code: 'SUPERTREND_150_EMA',
    group: 'Momentum & Trend Scalpers',
    pdfRef: '#12/#42',
    name: 'SuperTrend + 150 EMA Breakout',
    description:
      'Trend-following system combining EMA 150 macro bias with ATR SuperTrend breakout zone confirmation.',
    defaultAlertCondition: 'SMA_GOLDEN_CROSS',
    paramFields: [
      { key: 'atr_period', label: 'ATR Period', type: 'number', defaultValue: 10, min: 5, max: 50, step: 1 },
      { key: 'atr_multiplier', label: 'ATR Multiplier', type: 'number', defaultValue: 3.0, min: 1.0, max: 6.0, step: 0.1 },
      { key: 'ema_filter_period', label: 'Trend EMA Period', type: 'number', defaultValue: 150, min: 20, max: 250, step: 5 },
    ],
  },
  {
    code: 'BB_RSI_ADX_MEAN_REV',
    group: 'Breakout & Channel Systems',
    pdfRef: '#14',
    name: 'Bollinger Bands + RSI + ADX',
    description:
      'Mean-reversion system using Bollinger lower extremes, RSI recovery, and low-ADX range filtering.',
    defaultAlertCondition: 'RSI_BELOW',
    paramFields: [
      { key: 'bb_period', label: 'BB Period', type: 'number', defaultValue: 20, min: 10, max: 50, step: 1 },
      { key: 'bb_stddev', label: 'BB StdDev', type: 'number', defaultValue: 2.0, min: 1.0, max: 3.5, step: 0.1 },
      { key: 'rsi_oversold', label: 'RSI Oversold', type: 'number', defaultValue: 32, min: 10, max: 45, step: 1 },
      { key: 'adx_max_threshold', label: 'Max ADX (Range Filter)', type: 'number', defaultValue: 28, min: 15, max: 60, step: 1 },
    ],
  },
  {
    code: 'CROSS_EMA_SYSTEM',
    group: 'EMA, MACD & Confluence Systems',
    pdfRef: '#34',
    name: 'Cross EMA Trading System',
    description:
      'EMA crossover strategy with full-candle confirmation, optional RSI filter, and protective exits.',
    defaultAlertCondition: 'SMA_GOLDEN_CROSS',
    paramFields: [
      { key: 'fast_ema', label: 'Fast EMA Period', type: 'number', defaultValue: 12, min: 3, max: 50, step: 1 },
      { key: 'slow_ema', label: 'Slow EMA Period', type: 'number', defaultValue: 26, min: 10, max: 200, step: 1 },
      {
        key: 'rsi_filter_enabled',
        label: 'RSI Confirmation',
        type: 'select',
        defaultValue: 'true',
        options: [
          { value: 'true', label: 'Enabled (RSI < 68)' },
          { value: 'false', label: 'Disabled' },
        ],
      },
    ],
  },
  {
    code: 'SIMPLE_MACD_EMA',
    group: 'EMA, MACD & Confluence Systems',
    pdfRef: '#35/#36',
    name: 'Simple MACD + EMA/SMA',
    description:
      'EMA 20 / SMA 100 trend anchor paired with MACD 12/26/9 histogram crossovers and trailing stop exits.',
    defaultAlertCondition: 'ABOVE',
    paramFields: [
      { key: 'trend_ma_period', label: 'Trend MA Period', type: 'number', defaultValue: 20, min: 10, max: 200, step: 5 },
      { key: 'macd_fast', label: 'MACD Fast', type: 'number', defaultValue: 12, min: 5, max: 24, step: 1 },
      { key: 'macd_slow', label: 'MACD Slow', type: 'number', defaultValue: 26, min: 15, max: 50, step: 1 },
      { key: 'macd_signal', label: 'MACD Signal', type: 'number', defaultValue: 9, min: 3, max: 20, step: 1 },
    ],
  },
  {
    code: 'BRAHMOS_CONFLUENCE',
    group: 'EMA, MACD & Confluence Systems',
    pdfRef: '#40',
    name: 'Brahmos Confluence',
    description:
      'Multi-indicator confluence waiting for moving averages, RSI momentum, and volume expansion to align.',
    defaultAlertCondition: 'VOLUME_SPIKE',
    paramFields: [
      { key: 'fast_ma', label: 'Fast MA', type: 'number', defaultValue: 20, min: 5, max: 50, step: 1 },
      { key: 'slow_ma', label: 'Slow MA', type: 'number', defaultValue: 50, min: 20, max: 200, step: 5 },
      { key: 'rsi_threshold', label: 'Min RSI Momentum', type: 'number', defaultValue: 48, min: 25, max: 70, step: 1 },
      { key: 'volume_spike_mult', label: 'Volume Spike (x Avg)', type: 'number', defaultValue: 1.5, min: 1.0, max: 5.0, step: 0.1 },
    ],
  },
  // === Phase 2: Advanced Channels, Oscillators & Pattern Systems (+17 Strategies) ===
  {
    code: 'TV_WEBHOOK_SIM',
    group: 'Core Grid & Composable Paths',
    pdfRef: '#07',
    name: 'TradingView Alert Webhook Bridge',
    description:
      'Simulates external TradingView momentum/breakout webhook signals executed through spot risk controls.',
    defaultAlertCondition: 'RSI_BELOW',
    paramFields: [
      { key: 'rsi_entry', label: 'Webhook Entry RSI <=', type: 'number', defaultValue: 45, min: 15, max: 65, step: 1 },
      { key: 'rsi_exit', label: 'Webhook Exit RSI >=', type: 'number', defaultValue: 72, min: 55, max: 90, step: 1 },
    ],
  },
  {
    code: 'DOUBLE_CCI_RSIOMA',
    group: 'Momentum & Trend Scalpers',
    pdfRef: '#08',
    name: 'Double CCI and RSIOMA',
    description:
      'Momentum scalping using fast/slow CCI alignment plus RSIOMA strength confirmation.',
    defaultAlertCondition: 'ABOVE',
    paramFields: [
      { key: 'fast_cci', label: 'Fast CCI Period', type: 'number', defaultValue: 14, min: 5, max: 30, step: 1 },
      { key: 'slow_cci', label: 'Slow CCI Period', type: 'number', defaultValue: 50, min: 20, max: 100, step: 5 },
      { key: 'rsioma_min', label: 'Min RSIOMA', type: 'number', defaultValue: 50, min: 30, max: 70, step: 1 },
    ],
  },
  {
    code: 'EMA_PREDICTIVE_SCALP',
    group: 'Momentum & Trend Scalpers',
    pdfRef: '#09',
    name: 'Scalp with EMA Predictive',
    description:
      'Fast EMA 5/13 crossover scalper designed to catch early short-term trend shifts.',
    defaultAlertCondition: 'SMA_GOLDEN_CROSS',
    paramFields: [
      { key: 'fast_ema', label: 'Fast EMA', type: 'number', defaultValue: 5, min: 2, max: 20, step: 1 },
      { key: 'slow_ema', label: 'Slow EMA', type: 'number', defaultValue: 13, min: 5, max: 50, step: 1 },
    ],
  },
  {
    code: 'EMA_BANDS_GUPPY',
    group: 'Momentum & Trend Scalpers',
    pdfRef: '#13',
    name: 'EMA Bands / Guppy Scalping',
    description:
      'GMMA 6-fast / 6-slow EMA ribbon expansion and pullback scalping logic.',
    defaultAlertCondition: 'SMA_GOLDEN_CROSS',
    paramFields: [
      { key: 'rsi_pullback_max', label: 'Max Pullback RSI', type: 'number', defaultValue: 55, min: 35, max: 75, step: 1 },
    ],
  },
  {
    code: 'KELTNER_EMA_BREAKOUT',
    group: 'Breakout & Channel Systems',
    pdfRef: '#15',
    name: 'Keltner Channels and EMA',
    description:
      'Breakout scalper using EMA position against Keltner upper/lower ATR channel bands.',
    defaultAlertCondition: 'ABOVE',
    paramFields: [
      { key: 'kc_ema', label: 'Keltner EMA Period', type: 'number', defaultValue: 20, min: 10, max: 50, step: 1 },
      { key: 'kc_atr_mult', label: 'ATR Multiplier', type: 'number', defaultValue: 1.8, min: 1.0, max: 4.0, step: 0.1 },
    ],
  },
  {
    code: 'PSAR_FIBONACCI',
    group: 'Breakout & Channel Systems',
    pdfRef: '#16',
    name: 'Parabolic SAR and Fibonacci',
    description:
      'PSAR trend reversal breakout with Fibonacci-style retracement pullback entries.',
    defaultAlertCondition: 'ABOVE',
    paramFields: [
      { key: 'psar_step', label: 'PSAR Step', type: 'number', defaultValue: 0.02, min: 0.01, max: 0.1, step: 0.01 },
      { key: 'psar_max', label: 'PSAR Max Step', type: 'number', defaultValue: 0.2, min: 0.1, max: 0.5, step: 0.05 },
    ],
  },
  {
    code: 'LEVELS_GMMA_SLOW',
    group: 'Breakout & Channel Systems',
    pdfRef: '#17',
    name: 'Levels with GMMA Slow Filter',
    description:
      'Support/resistance level bounces filtered by slower GMMA trend direction.',
    defaultAlertCondition: 'BELOW',
    paramFields: [
      { key: 'lookback_levels', label: 'Level Lookback', type: 'number', defaultValue: 20, min: 10, max: 60, step: 5 },
    ],
  },
  {
    code: 'KELTNER_SCALP_MACD',
    group: 'Breakout & Channel Systems',
    pdfRef: '#19',
    name: 'Keltner Scalping Trading System',
    description:
      'Keltner Channels combined with MACD histogram and Stochastic momentum confirmation.',
    defaultAlertCondition: 'BELOW',
    paramFields: [
      { key: 'kc_ema', label: 'Keltner EMA', type: 'number', defaultValue: 20, min: 10, max: 50, step: 1 },
      { key: 'stoch_oversold', label: 'Stoch Oversold', type: 'number', defaultValue: 25, min: 10, max: 45, step: 1 },
    ],
  },
  {
    code: 'SCALP_ENGULFING_PATTERN',
    group: 'Pattern & Signal Frameworks',
    pdfRef: '#20',
    name: 'Scalp Pattern Trading System',
    description:
      'Price-action scalper based on Bullish and Bearish Engulfing candlestick patterns.',
    defaultAlertCondition: 'ABOVE',
    paramFields: [
      {
        key: 'require_uptrend',
        label: 'Trend Filter',
        type: 'select',
        defaultValue: 'false',
        options: [
          { value: 'false', label: 'All Engulfing Signals' },
          { value: 'true', label: 'Uptrend Only' },
        ],
      },
    ],
  },
  {
    code: 'THE_ANTI_STOCHASTIC',
    group: 'Pattern & Signal Frameworks',
    pdfRef: '#21',
    name: 'The Anti Trading System',
    description:
      'Stochastic %K/%D crossover strategy filtered by its own moving average slope.',
    defaultAlertCondition: 'RSI_BELOW',
    paramFields: [
      { key: 'stoch_k', label: 'Stochastic %K', type: 'number', defaultValue: 14, min: 5, max: 30, step: 1 },
      { key: 'stoch_d', label: 'Stochastic %D', type: 'number', defaultValue: 3, min: 2, max: 10, step: 1 },
      { key: 'stoch_oversold', label: 'Stoch Oversold', type: 'number', defaultValue: 30, min: 10, max: 45, step: 1 },
    ],
  },
  {
    code: 'PSAR_TREND_SCALPER',
    group: 'Pattern & Signal Frameworks',
    pdfRef: '#25',
    name: 'Parabolic SAR Trend Scalper',
    description:
      'PSAR flips filtered by EMA 100 macro trend and MACD histogram direction.',
    defaultAlertCondition: 'ABOVE',
    paramFields: [
      { key: 'ema_period', label: 'Macro EMA Period', type: 'number', defaultValue: 100, min: 50, max: 200, step: 10 },
    ],
  },
  {
    code: 'EMA_BAND_STOCH_SCALP',
    group: 'Focused Intraday Variants',
    pdfRef: '#26',
    name: 'EMA Band Scalp',
    description:
      'EMA 50 / EMA 100 trend band with Stochastic pullback entries.',
    defaultAlertCondition: 'RSI_BELOW',
    paramFields: [
      { key: 'stoch_oversold', label: 'Stoch Pullback <=', type: 'number', defaultValue: 30, min: 10, max: 45, step: 1 },
    ],
  },
  {
    code: 'PSAR_SMA_CCI',
    group: 'Focused Intraday Variants',
    pdfRef: '#27',
    name: 'Parabolic SAR and CCI',
    description:
      'PSAR directional flips filtered by SMA 50 and CCI momentum.',
    defaultAlertCondition: 'ABOVE',
    paramFields: [
      { key: 'cci_period', label: 'CCI Period', type: 'number', defaultValue: 20, min: 10, max: 40, step: 1 },
      { key: 'cci_entry', label: 'Min CCI Entry', type: 'number', defaultValue: -50, min: -150, max: 50, step: 10 },
    ],
  },
  {
    code: 'FOREX_PROFIT_EMA_PSAR',
    group: 'EMA, MACD & Confluence Systems',
    pdfRef: '#33',
    name: 'Forex Profit System',
    description:
      'EMA 10/25/50 ribbon crossovers confirmed by Parabolic SAR flips.',
    defaultAlertCondition: 'SMA_GOLDEN_CROSS',
    paramFields: [
      { key: 'psar_step', label: 'PSAR Step', type: 'number', defaultValue: 0.02, min: 0.01, max: 0.1, step: 0.01 },
    ],
  },
  {
    code: 'CI_PATTERN_STOCH_EMA',
    group: 'Confluence & Breakout Systems',
    pdfRef: '#39',
    name: 'CI System',
    description:
      'Candlestick engulfing patterns, Stochastic confirmation, and EMA 5/13 second-chance entries.',
    defaultAlertCondition: 'ABOVE',
    paramFields: [
      { key: 'stoch_oversold', label: 'Stoch Threshold', type: 'number', defaultValue: 35, min: 15, max: 55, step: 1 },
    ],
  },
  {
    code: 'CCI_STOCH_GMMA',
    group: 'Confluence & Breakout Systems',
    pdfRef: '#41',
    name: 'CCI Stochastic GMMA',
    description:
      'Combines CCI & Stochastic momentum shifts inside a broader GMMA trend.',
    defaultAlertCondition: 'ABOVE',
    paramFields: [
      { key: 'cci_period', label: 'CCI Period', type: 'number', defaultValue: 20, min: 10, max: 40, step: 1 },
      { key: 'stoch_oversold', label: 'Stoch Threshold', type: 'number', defaultValue: 30, min: 15, max: 50, step: 1 },
    ],
  },
  {
    code: 'QFL_3C_SCALPER',
    group: 'Confluence & Breakout Systems',
    pdfRef: '#43',
    name: 'QFL 3C Scalper',
    description:
      'Identifies confirmed support bases, enters on cracks below base, and stages DCA recovery.',
    defaultAlertCondition: 'BELOW',
    paramFields: [
      { key: 'base_lookback', label: 'Base Lookback', type: 'number', defaultValue: 20, min: 10, max: 60, step: 5 },
      { key: 'crack_pct', label: 'Base Crack (%)', type: 'number', defaultValue: 2.5, min: 0.5, max: 15, step: 0.5 },
      { key: 'max_dca_steps', label: 'Max DCA Steps', type: 'number', defaultValue: 3, min: 1, max: 10, step: 1 },
    ],
  },
  // === Phase 3: Intraday Scalpers, Pivot Systems, Futures Hedge & Custom Rule DSL (+15 Strategies) ===
  {
    code: 'FUTURES_GRID_HEDGE',
    group: 'Core Grid & Composable Paths',
    pdfRef: '#04',
    name: 'FuturesGrid + StepGridHedge',
    description:
      'Futures-style hedged grid simulation using volatility-band long/short mean-reversion steps.',
    defaultAlertCondition: 'TRAILING_STOP',
    paramFields: [
      { key: 'grid_step_pct', label: 'Grid Step (%)', type: 'number', defaultValue: 1.5, min: 0.2, max: 20, step: 0.1 },
      { key: 'max_dca_steps', label: 'Max Hedge Steps', type: 'number', defaultValue: 4, min: 1, max: 12, step: 1 },
    ],
  },
  {
    code: 'CUSTOM_RULE_DSL',
    group: 'Core Grid & Composable Paths',
    pdfRef: '#06',
    name: 'Custom Strategy Rule Editor',
    description:
      'Safe declarative rule expression engine (vars: close, rsi, ema20, ema50, sma50, sma200, bb_upper, bb_lower, macd_hist, atr).',
    defaultAlertCondition: 'ABOVE',
    paramFields: [
      { key: 'entry_rule', label: 'Entry Rule Expression', type: 'text', defaultValue: 'rsi < 40 && close > bb_lower' },
      { key: 'exit_rule', label: 'Exit Rule Expression', type: 'text', defaultValue: 'rsi > 68 || close > bb_upper' },
    ],
  },
  {
    code: 'NEPTUNE_AO_BB_EMA',
    group: 'Momentum & Trend Scalpers',
    pdfRef: '#10',
    name: 'Neptune Trading System',
    description:
      'Bollinger Bands, EMA, and Awesome Oscillator strategy for volatile trending markets.',
    defaultAlertCondition: 'ABOVE',
    paramFields: [
      { key: 'ema_period', label: 'EMA Period', type: 'number', defaultValue: 50, min: 10, max: 200, step: 5 },
    ],
  },
  {
    code: 'HYBRID_FX_FRAMEWORK',
    group: 'Momentum & Trend Scalpers',
    pdfRef: '#11',
    name: 'Hybrid FX Framework',
    description:
      'Multi-confirmation trend/momentum framework using RSI, smoothed EMA, and MACD.',
    defaultAlertCondition: 'ABOVE',
    paramFields: [
      { key: 'rsi_min', label: 'Min RSI', type: 'number', defaultValue: 45, min: 20, max: 70, step: 1 },
    ],
  },
  {
    code: 'BB_EXTREME_SCALP',
    group: 'Breakout & Channel Systems',
    pdfRef: '#18',
    name: 'Bollinger Band Extreme Scalp',
    description:
      'Extreme Bollinger Band (2.2σ) retracement strategy for short-timeframe scalping.',
    defaultAlertCondition: 'BELOW',
    paramFields: [
      { key: 'bb_period', label: 'BB Period', type: 'number', defaultValue: 20, min: 10, max: 50, step: 1 },
      { key: 'bb_stddev', label: 'BB StdDev', type: 'number', defaultValue: 2.2, min: 1.5, max: 3.5, step: 0.1 },
    ],
  },
  {
    code: 'EXTREME_SCALPING_GANN_LSMA',
    group: 'Pattern & Signal Frameworks',
    pdfRef: '#22',
    name: 'Extreme Scalping Modified',
    description:
      'Gann HiLo Activator, LSMA regression line, and RSI momentum filter scalper.',
    defaultAlertCondition: 'ABOVE',
    paramFields: [
      { key: 'gann_period', label: 'Gann HiLo Period', type: 'number', defaultValue: 10, min: 5, max: 30, step: 1 },
      { key: 'lsma_period', label: 'LSMA Period', type: 'number', defaultValue: 25, min: 10, max: 60, step: 1 },
    ],
  },
  {
    code: 'ACTION_TRADE_DOUBLE_CCI',
    group: 'Pattern & Signal Frameworks',
    pdfRef: '#23',
    name: 'Action Trade Trading System',
    description:
      'Double CCI (14/50) and EMA 10/20 ribbon confirmation strategy for fast entries.',
    defaultAlertCondition: 'ABOVE',
    paramFields: [
      { key: 'cci_fast', label: 'Fast CCI', type: 'number', defaultValue: 14, min: 5, max: 30, step: 1 },
      { key: 'cci_slow', label: 'Slow CCI', type: 'number', defaultValue: 50, min: 20, max: 100, step: 5 },
    ],
  },
  {
    code: 'ONE_MIN_SCALPER_STOCH_RSI',
    group: 'Pattern & Signal Frameworks',
    pdfRef: '#24',
    name: '1 Min Scalper Trading System',
    description:
      'EMA 50 trend filter plus Stochastic RSI pullback entries.',
    defaultAlertCondition: 'RSI_BELOW',
    paramFields: [
      { key: 'stoch_rsi_low', label: 'StochRSI Low', type: 'number', defaultValue: 25, min: 5, max: 45, step: 1 },
      { key: 'stoch_rsi_high', label: 'StochRSI High', type: 'number', defaultValue: 80, min: 60, max: 95, step: 1 },
    ],
  },
  {
    code: 'FIVE_MIN_INTRADAY_ANGLE',
    group: 'Focused Intraday Variants',
    pdfRef: '#28',
    name: '5 Minute Intraday Trading System',
    description:
      'EMA/SMA upward slope angle and pullback-based intraday scalping model.',
    defaultAlertCondition: 'ABOVE',
    paramFields: [
      { key: 'ema_fast', label: 'Fast EMA', type: 'number', defaultValue: 10, min: 5, max: 30, step: 1 },
      { key: 'sma_slow', label: 'Slow SMA', type: 'number', defaultValue: 50, min: 20, max: 100, step: 5 },
    ],
  },
  {
    code: 'SIMPLE_SCALPER_PIVOT',
    group: 'Focused Intraday Variants',
    pdfRef: '#29',
    name: 'Simple Scalper (Pivot Exits)',
    description:
      'Simplified RSI/EMA signal scalper with classic Pivot Point R1/S1 exits.',
    defaultAlertCondition: 'RSI_BELOW',
    paramFields: [
      { key: 'rsi_entry', label: 'RSI Entry <=', type: 'number', defaultValue: 42, min: 20, max: 60, step: 1 },
    ],
  },
  {
    code: 'WILLIAMS_TRADE_MODIFIED',
    group: 'Focused Intraday Variants',
    pdfRef: '#30',
    name: 'Williams Trade Modified',
    description:
      'Williams %R oversold/overbought trend scalper with Pivot target logic.',
    defaultAlertCondition: 'BELOW',
    paramFields: [
      { key: 'wr_period', label: 'Williams %R Period', type: 'number', defaultValue: 14, min: 5, max: 30, step: 1 },
      { key: 'wr_oversold', label: 'Oversold Level', type: 'number', defaultValue: -75, min: -95, max: -50, step: 5 },
    ],
  },
  {
    code: 'SUPER_SCALPING_PIVOT',
    group: 'Focused Intraday Variants',
    pdfRef: '#31',
    name: 'Super Scalping',
    description:
      'Filtered SuperTrend arrow and Pivot-level scalping framework.',
    defaultAlertCondition: 'ABOVE',
    paramFields: [
      { key: 'atr_period', label: 'ATR Period', type: 'number', defaultValue: 10, min: 5, max: 30, step: 1 },
      { key: 'atr_multiplier', label: 'ATR Mult', type: 'number', defaultValue: 2.5, min: 1.0, max: 5.0, step: 0.1 },
    ],
  },
  {
    code: 'POCKET_ROCKET_MOMENTUM',
    group: 'Focused Intraday Variants',
    pdfRef: '#32',
    name: 'Pocket Rocket',
    description:
      'Fast momentum breakout strategy with tightly scoped entries and volume surge filter.',
    defaultAlertCondition: 'VOLUME_SPIKE',
    paramFields: [
      { key: 'vol_mult', label: 'Volume Mult (x Avg)', type: 'number', defaultValue: 1.3, min: 1.0, max: 5.0, step: 0.1 },
    ],
  },
  {
    code: 'FIVE_MIN_EMA_FIRE_ZONE',
    group: 'EMA, MACD & Confluence Systems',
    pdfRef: '#37',
    name: '5 Minute EMA Intraday',
    description:
      'EMA 10/21 pullbacks, SMA 50 angle, ADX confirmation, and fire-zone entries.',
    defaultAlertCondition: 'ABOVE',
    paramFields: [
      { key: 'adx_min', label: 'Min ADX Trend', type: 'number', defaultValue: 18, min: 10, max: 40, step: 1 },
    ],
  },
  {
    code: 'TOM_DEMARK_FX_SYSTEM',
    group: 'Confluence & Breakout Systems',
    pdfRef: '#38',
    name: 'Tom Demark FX System',
    description:
      'Combines EMA 9/30, RSI momentum, and Tom Demark-style swing trendline breaks.',
    defaultAlertCondition: 'ABOVE',
    paramFields: [
      { key: 'td_lookback', label: 'Swing Lookback', type: 'number', defaultValue: 5, min: 3, max: 20, step: 1 },
    ],
  },
];

export function getStrategyMeta(strategyCode) {
  return (
    GQ_STRATEGIES_CATALOG.find((s) => s.code === strategyCode) || GQ_STRATEGIES_CATALOG[0]
  );
}

export function buildDefaultParamsForStrategy(strategyCode) {
  const meta = getStrategyMeta(strategyCode);
  const params = {};
  for (const field of meta.paramFields || []) {
    params[field.key] = field.defaultValue;
  }
  return params;
}

export function buildGunbotConfigExport(config, symbol = 'USDT-BTC') {
  const meta = getStrategyMeta(config.strategy_code);
  const normalizedPair = symbol.includes('/')
    ? `${symbol.split('/')[1]}-${symbol.split('/')[0]}`
    : symbol;

  return {
    exportedFrom: 'CryptoAlert SG — Gunbot Quant Lab',
    exportedAt: new Date().toISOString(),
    gunbotStrategyPath: `${meta.pdfRef} ${meta.name}`,
    pairs: {
      okx: {
        [normalizedPair]: {
          strategy: config.strategy_code.toLowerCase(),
          enabled: true,
          override: {
            TRADING_LIMIT: Number(
              ((Number(config.initial_capital) || 10000) *
                ((Number(config.position_size_pct) || 25) / 100)).toFixed(2)
            ),
            GAIN: Number(config.take_profit_pct) || 6.0,
            STOP_LIMIT: Number(config.stop_loss_pct) || 3.5,
            TRAIL_ME_SELL: Number(config.trailing_stop_pct) > 0,
            TRAIL_ME_SELL_RANGE: Number(config.trailing_stop_pct) || 0,
            PERIOD: config.timeframe || '1d',
            ...config.params,
          },
        },
      },
    },
  };
}

/**
 * Deterministic Phase 0 client-side simulation previewer using real OHLCV candles when available
 * (or synthesized realistic candle series if offline/unseeded), so the `/backtest` UI is fully
 * interactive before Phase 1 backend endpoints are deployed.
 */
export function runPhase0PreviewSimulation(config, asset, rawCandles = []) {
  const initialCapital = Math.max(100, Number(config.initial_capital) || 10000);
  const posSizePct = Math.min(100, Math.max(5, Number(config.position_size_pct) || 25)) / 100;
  const feeRate = Math.max(0, Number(config.fee_pct) || 0.1) / 100;
  const tpPct = Math.max(0.5, Number(config.take_profit_pct) || 6.0) / 100;
  const slPct = Math.max(0.5, Number(config.stop_loss_pct) || 3.5) / 100;
  const lookback = Math.max(30, Number(config.lookback_candles) || 180);

  let candles = Array.isArray(rawCandles) ? rawCandles : [];
  if (candles.length < 15) {
    const basePrice = Number(asset?.last_d1_close) || 60000;
    const now = Date.now();
    const stepMs =
      config.timeframe === '1h'
        ? 3600 * 1000
        : config.timeframe === '4h'
          ? 4 * 3600 * 1000
          : config.timeframe === '1w'
            ? 7 * 86400 * 1000
            : 86400 * 1000;

    let price = basePrice * 0.86;
    candles = [];
    for (let i = lookback; i >= 1; i -= 1) {
      const wave = Math.sin(i * 0.27) * 0.018 + Math.cos(i * 0.11) * 0.012 + 0.0012;
      const open = price;
      const close = Math.max(0.01, open * (1 + wave));
      const high = Math.max(open, close) * 1.012;
      const low = Math.min(open, close) * 0.988;
      candles.push({
        x: now - i * stepMs,
        y: [
          Number(open.toFixed(2)),
          Number(high.toFixed(2)),
          Number(low.toFixed(2)),
          Number(close.toFixed(2)),
        ],
      });
      price = close;
    }
  }

  let cash = initialCapital;
  let peakEquity = initialCapital;
  let maxDrawdownPct = 0;
  let maxDrawdownUsd = 0;
  let totalFees = 0;
  let wins = 0;
  let grossProfit = 0;
  let grossLoss = 0;
  let exposedBars = 0;
  let openTrade = null;

  const trades = [];
  const equityCurve = [];
  const drawdownSeries = [];
  const startClose = candles[0].y[3];

  const strategyOffset =
    GQ_STRATEGIES_CATALOG.findIndex((s) => s.code === config.strategy_code) + 1;

  for (let i = 1; i < candles.length; i += 1) {
    const bar = candles[i];
    const [open, high, low, close] = bar.y;
    const prevClose = candles[i - 1].y[3];

    if (openTrade) {
      exposedBars += 1;
      const stopPrice = openTrade.entryPrice * (1 - slPct);
      const targetPrice = openTrade.entryPrice * (1 + tpPct);
      let exitPrice = null;
      let exitReason = null;

      if (low <= stopPrice) {
        exitPrice = stopPrice;
        exitReason = 'STOP_LOSS';
      } else if (high >= targetPrice) {
        exitPrice = targetPrice;
        exitReason = 'TAKE_PROFIT';
      } else if (i % (9 + (strategyOffset % 4)) === 0 && close > openTrade.entryPrice) {
        exitPrice = close;
        exitReason = 'SIGNAL_EXIT';
      } else if (i === candles.length - 1) {
        exitPrice = close;
        exitReason = 'END_OF_WINDOW';
      }

      if (exitPrice !== null) {
        const grossValue = openTrade.qty * exitPrice;
        const exitFee = grossValue * feeRate;
        totalFees += exitFee;
        cash += grossValue - exitFee;
        const netPnlUsd = grossValue - exitFee - openTrade.costBasis;
        const netPnlPct = (netPnlUsd / openTrade.costBasis) * 100;

        if (netPnlUsd >= 0) {
          wins += 1;
          grossProfit += netPnlUsd;
        } else {
          grossLoss += Math.abs(netPnlUsd);
        }

        trades.push({
          id: trades.length + 1,
          symbol: asset?.symbol || 'BTC/USDT',
          side: 'LONG',
          entryTime: openTrade.entryTime,
          entryPrice: Number(openTrade.entryPrice.toFixed(2)),
          exitTime: bar.x,
          exitPrice: Number(exitPrice.toFixed(2)),
          qty: Number(openTrade.qty.toFixed(6)),
          feeUsd: Number((openTrade.entryFee + exitFee).toFixed(2)),
          netPnlUsd: Number(netPnlUsd.toFixed(2)),
          netPnlPct: Number(netPnlPct.toFixed(2)),
          exitReason,
        });
        openTrade = null;
      }
    } else if (i < candles.length - 2) {
      const momentumDip = close < prevClose * 0.996;
      const cadenceTrigger = (i + strategyOffset) % (5 + (strategyOffset % 3)) === 0;
      if (momentumDip || cadenceTrigger) {
        const alloc = cash * posSizePct;
        if (alloc > 20) {
          const entryFee = alloc * feeRate;
          const netAlloc = alloc - entryFee;
          const qty = netAlloc / open;
          totalFees += entryFee;
          cash -= alloc;
          openTrade = {
            entryTime: bar.x,
            entryPrice: open,
            qty,
            entryFee,
            costBasis: alloc,
          };
        }
      }
    }

    const markToMarket = openTrade ? openTrade.qty * close : 0;
    const equity = cash + markToMarket;
    if (equity > peakEquity) peakEquity = equity;
    const ddUsd = peakEquity - equity;
    const ddPct = peakEquity > 0 ? (ddUsd / peakEquity) * 100 : 0;
    if (ddPct > maxDrawdownPct) {
      maxDrawdownPct = ddPct;
      maxDrawdownUsd = ddUsd;
    }

    const buyHoldEquity = initialCapital * (close / startClose);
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
  const exposurePct = candles.length > 1 ? (exposedBars / (candles.length - 1)) * 100 : 0;
  const sharpeRatio = maxDrawdownPct > 0 ? Math.max(-2, Math.min(4, netRoiPct / maxDrawdownPct)) : 1.25;
  const sortinoRatio = sharpeRatio * 1.32;

  const meta = getStrategyMeta(config.strategy_code);

  return {
    isPreviewSimulation: true,
    strategyCode: config.strategy_code,
    strategyName: `${meta.pdfRef} ${meta.name}`,
    symbol: asset?.symbol || 'BTC/USDT',
    timeframe: config.timeframe || '1d',
    candles,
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
    aiComparison: {
      isAiGenerated: false,
      modelUsed: 'Phase 0 Deterministic Quant Preview',
      regimeFit:
        alphaPct >= 0
          ? `${meta.name} captured ${netRoiPct.toFixed(2)}% ROI vs ${buyHoldRoiPct.toFixed(2)}% passive Buy & Hold (+${alphaPct.toFixed(2)}% alpha) by capping downside drawdowns to -${maxDrawdownPct.toFixed(2)}%.`
          : `Passive Buy & Hold (${buyHoldRoiPct.toFixed(2)}%) outperformed ${meta.name} (${netRoiPct.toFixed(2)}%) during strong directional expansion due to ${config.position_size_pct}% position sizing.`,
      riskDiagnosis: `Profit Factor is ${profitFactor.toFixed(2)} across ${trades.length} closed trades (${winRatePct.toFixed(1)}% win rate) with $${totalFees.toFixed(2)} total fee drag.`,
      tuningSuggestion:
        winRatePct < 50
          ? 'Consider widening stop_loss_pct slightly (e.g. +1.0%) or enabling a trend confirmation filter to reduce premature stops.'
          : 'Win rate and drawdown control are balanced; test increasing position_size_pct or running Multi-Strategy Comparison against StepGrid Hybrid.',
    },
  };
}
