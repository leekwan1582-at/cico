/**
 * @file Technical Indicator Calculation Service
 * @description Provides mathematical calculation routines for technical indicators
 * (RSI_14, SMA_50, SMA_200, SMA Crossovers, 20-day Volume Average and Volume Spikes)
 * derived directly from daily OHLCV candlestick records.
 * @module services/indicatorService
 */

/**
 * Calculates the Relative Strength Index (RSI) using Wilder's smoothed moving average method
 * or standard standard exponential/simple moving average for a specified period (default 14).
 *
 * @param {Array<number>} closePrices - Array of closing prices sorted chronologically (oldest to newest).
 * @param {number} [period=14] - Lookback period.
 * @returns {number|null} Current RSI value (0 to 100), or null if insufficient data.
 */
function calculateRSI(closePrices, period = 14) {
  if (!Array.isArray(closePrices) || closePrices.length < period + 1) {
    return null;
  }

  // Calculate price changes
  const changes = [];
  for (let i = 1; i < closePrices.length; i++) {
    changes.push(closePrices[i] - closePrices[i - 1]);
  }

  // Initial average gain and loss over the first 'period' changes
  let totalGain = 0;
  let totalLoss = 0;

  for (let i = 0; i < period; i++) {
    const diff = changes[i];
    if (diff > 0) {
      totalGain += diff;
    } else {
      totalLoss += Math.abs(diff);
    }
  }

  let avgGain = totalGain / period;
  let avgLoss = totalLoss / period;

  // Wilder's smoothing for subsequent periods
  for (let i = period; i < changes.length; i++) {
    const diff = changes[i];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }

  if (avgLoss === 0) {
    return 100;
  }
  if (avgGain === 0) {
    return 0;
  }

  const rs = avgGain / avgLoss;
  const rsi = 100 - (100 / (1 + rs));
  return parseFloat(rsi.toFixed(2));
}

/**
 * Calculates Simple Moving Average (SMA) for an array of numbers over a given period.
 *
 * @param {Array<number>} values - Series values in chronological order (oldest to newest).
 * @param {number} period - Number of periods for SMA.
 * @param {number} [offset=0] - Offset from the end (0 = latest, 1 = previous day, etc.).
 * @returns {number|null} Calculated SMA or null if not enough elements.
 */
function calculateSMA(values, period, offset = 0) {
  if (!Array.isArray(values) || values.length < period + offset) {
    return null;
  }
  const endIndex = values.length - offset;
  const startIndex = endIndex - period;
  let sum = 0;
  for (let i = startIndex; i < endIndex; i++) {
    sum += Number(values[i]) || 0;
  }
  return sum / period;
}

/**
 * Evaluates SMA Golden Cross or Death Cross (e.g. 50-day / 200-day SMA).
 * - Golden Cross: Fast SMA crosses ABOVE Slow SMA (current fast >= slow AND prev fast <= slow).
 * - Death Cross: Fast SMA crosses BELOW Slow SMA (current fast <= slow AND prev fast >= slow).
 *
 * @param {Array<number>} closePrices - Chronologically ordered closes (oldest to newest).
 * @param {number} [fastPeriod=50] - Fast SMA period.
 * @param {number} [slowPeriod=200] - Slow SMA period.
 * @returns {{
 *   fastSMA: number|null,
 *   slowSMA: number|null,
 *   prevFastSMA: number|null,
 *   prevSlowSMA: number|null,
 *   isGoldenCross: boolean,
 *   isDeathCross: boolean
 * }}
 */
function evaluateSMACross(closePrices, fastPeriod = 50, slowPeriod = 200) {
  const result = {
    fastSMA: null,
    slowSMA: null,
    prevFastSMA: null,
    prevSlowSMA: null,
    isGoldenCross: false,
    isDeathCross: false,
  };

  if (!Array.isArray(closePrices) || closePrices.length < slowPeriod) {
    return result;
  }

  // Current values
  result.fastSMA = calculateSMA(closePrices, fastPeriod, 0);
  result.slowSMA = calculateSMA(closePrices, slowPeriod, 0);

  // Previous day values if at least slowPeriod + 1 candles exist
  if (closePrices.length >= slowPeriod + 1) {
    result.prevFastSMA = calculateSMA(closePrices, fastPeriod, 1);
    result.prevSlowSMA = calculateSMA(closePrices, slowPeriod, 1);
  } else {
    // If exact boundary, approximate previous using identical or slight prior
    result.prevFastSMA = result.fastSMA;
    result.prevSlowSMA = result.slowSMA;
  }

  if (result.fastSMA !== null && result.slowSMA !== null) {
    // Cross detection
    if (result.prevFastSMA !== null && result.prevSlowSMA !== null) {
      result.isGoldenCross = (result.prevFastSMA <= result.prevSlowSMA) && (result.fastSMA >= result.slowSMA);
      result.isDeathCross = (result.prevFastSMA >= result.prevSlowSMA) && (result.fastSMA <= result.slowSMA);
    } else {
      // Static relation if previous day cannot be computed
      result.isGoldenCross = result.fastSMA >= result.slowSMA;
      result.isDeathCross = result.fastSMA <= result.slowSMA;
    }
  }

  return result;
}

/**
 * Evaluates whether current volume exceeds N times the 20-day historical moving average volume.
 *
 * @param {Array<number>} volumes - Chronological array of volumes (oldest to newest).
 * @param {number} [multiplier=2.0] - Spike threshold factor (e.g. 2.0x, 3.0x).
 * @param {number} [period=20] - Number of baseline historical days (excluding current day).
 * @returns {{
 *   currentVolume: number,
 *   avgVolume20: number|null,
 *   volumeRatio: number|null,
 *   isSpike: boolean
 * }}
 */
function evaluateVolumeSpike(volumes, multiplier = 2.0, period = 20) {
  const result = {
    currentVolume: 0,
    avgVolume20: null,
    volumeRatio: null,
    isSpike: false,
  };

  if (!Array.isArray(volumes) || volumes.length === 0) {
    return result;
  }

  const currentVolume = Number(volumes[volumes.length - 1]) || 0;
  result.currentVolume = currentVolume;

  // We need historical baseline volume. If available, use preceding 'period' days (offset = 1)
  if (volumes.length >= period + 1) {
    result.avgVolume20 = calculateSMA(volumes, period, 1);
  } else if (volumes.length > 1) {
    // If fewer than 20 days, average available historical days
    const availableHist = volumes.slice(0, volumes.length - 1);
    const sum = availableHist.reduce((acc, v) => acc + (Number(v) || 0), 0);
    result.avgVolume20 = sum / availableHist.length;
  } else {
    // Only 1 day
    result.avgVolume20 = currentVolume;
  }

  if (result.avgVolume20 && result.avgVolume20 > 0) {
    result.volumeRatio = parseFloat((currentVolume / result.avgVolume20).toFixed(2));
    result.isSpike = result.volumeRatio >= multiplier;
  } else if (currentVolume > 0 && (!result.avgVolume20 || result.avgVolume20 === 0)) {
    result.volumeRatio = multiplier + 1;
    result.isSpike = true;
  }

  return result;
}

/**
 * Helper to compute technical indicators directly from an array of OHLCV candle records
 * (objects with close_price, volume, or array rows [timestamp, open, high, low, close, volume]).
 *
 * @param {Array<object|Array>} candles - Array of candle objects or CCXT tuples.
 * @returns {{
 *   rsi14: number|null,
 *   sma50: number|null,
 *   sma200: number|null,
 *   smaCross: { isGoldenCross: boolean, isDeathCross: boolean, fastSMA: number|null, slowSMA: number|null },
 *   volumeSpike: { currentVolume: number, avgVolume20: number|null, volumeRatio: number|null, isSpike: boolean }
 * }}
 */
function computeIndicatorsFromCandles(candles) {
  if (!Array.isArray(candles) || candles.length === 0) {
    return {
      rsi14: null,
      sma50: null,
      sma200: null,
      smaCross: { isGoldenCross: false, isDeathCross: false, fastSMA: null, slowSMA: null },
      volumeSpike: { currentVolume: 0, avgVolume20: null, volumeRatio: null, isSpike: false },
    };
  }

  // Extract close prices and volumes in chronological order
  const closePrices = [];
  const volumes = [];

  for (const c of candles) {
    if (Array.isArray(c)) {
      // CCXT tuple [timestamp, open, high, low, close, volume]
      closePrices.push(parseFloat(c[4]) || 0);
      volumes.push(parseFloat(c[5]) || 0);
    } else if (c && typeof c === "object") {
      // DB row or object { close_price, volume }
      const close = c.close_price !== undefined ? c.close_price : (c.close !== undefined ? c.close : (c.y ? c.y[3] : 0));
      const vol = c.volume !== undefined ? c.volume : (c.v !== undefined ? c.v : 0);
      closePrices.push(parseFloat(close) || 0);
      volumes.push(parseFloat(vol) || 0);
    }
  }

  const rsi14 = calculateRSI(closePrices, 14);
  const smaCross = evaluateSMACross(closePrices, 50, 200);
  const volumeSpike = evaluateVolumeSpike(volumes, 2.0, 20);

  return {
    rsi14,
    sma50: smaCross.fastSMA,
    sma200: smaCross.slowSMA,
    smaCross,
    volumeSpike,
  };
}

/**
 * Calculates Exponential Moving Average (EMA) for an array of numbers over a given period.
 *
 * @param {Array<number>} values - Series values in chronological order (oldest to newest).
 * @param {number} period - Number of periods for EMA.
 * @returns {Array<number>} Array of calculated EMA values corresponding to values index.
 */
function calculateEMA(values, period) {
  if (!Array.isArray(values) || values.length < period) {
    return [];
  }

  const k = 2 / (period + 1);
  const emaValues = new Array(values.length).fill(null);

  // Initial EMA is simple moving average of first 'period' values
  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += Number(values[i]) || 0;
  }
  let prevEma = sum / period;
  emaValues[period - 1] = prevEma;

  for (let i = period; i < values.length; i++) {
    const val = Number(values[i]) || 0;
    const currentEma = val * k + prevEma * (1 - k);
    emaValues[i] = currentEma;
    prevEma = currentEma;
  }

  return emaValues;
}

/**
 * Calculates Moving Average Convergence Divergence (MACD).
 * Standard parameters: fast=12, slow=26, signal=9.
 *
 * @param {Array<number>} closePrices - Chronological close prices.
 * @param {number} [fastPeriod=12]
 * @param {number} [slowPeriod=26]
 * @param {number} [signalPeriod=9]
 * @returns {{
 *   macdLine: number|null,
 *   signalLine: number|null,
 *   histogram: number|null,
 *   isBullishCross: boolean,
 *   isBearishCross: boolean
 * }}
 */
function calculateMACD(closePrices, fastPeriod = 12, slowPeriod = 26, signalPeriod = 9) {
  const result = {
    macdLine: null,
    signalLine: null,
    histogram: null,
    isBullishCross: false,
    isBearishCross: false,
  };

  if (!Array.isArray(closePrices) || closePrices.length < slowPeriod + signalPeriod) {
    return result;
  }

  const fastEma = calculateEMA(closePrices, fastPeriod);
  const slowEma = calculateEMA(closePrices, slowPeriod);

  // Compute MACD Line = fastEma - slowEma
  const macdSeries = [];
  const validMacdIndices = [];

  for (let i = 0; i < closePrices.length; i++) {
    if (fastEma[i] !== null && slowEma[i] !== null) {
      macdSeries.push(fastEma[i] - slowEma[i]);
      validMacdIndices.push(i);
    }
  }

  if (macdSeries.length < signalPeriod) {
    return result;
  }

  // Signal Line is EMA(9) of MACD series
  const signalEma = calculateEMA(macdSeries, signalPeriod);

  const latestIdx = macdSeries.length - 1;
  const prevIdx = latestIdx - 1;

  const currentMacd = macdSeries[latestIdx];
  const currentSignal = signalEma[latestIdx];

  if (currentMacd !== undefined && currentSignal !== null && currentSignal !== undefined) {
    result.macdLine = Number(currentMacd.toFixed(4));
    result.signalLine = Number(currentSignal.toFixed(4));
    result.histogram = Number((currentMacd - currentSignal).toFixed(4));

    if (prevIdx >= 0 && signalEma[prevIdx] !== null) {
      const prevMacd = macdSeries[prevIdx];
      const prevSignal = signalEma[prevIdx];
      result.isBullishCross = prevMacd <= prevSignal && currentMacd > currentSignal;
      result.isBearishCross = prevMacd >= prevSignal && currentMacd < currentSignal;
    }
  }

  return result;
}

/**
 * Calculates Bollinger Bands (BB) for a series of closing prices.
 * Standard parameters: period=20, stdDevMultiplier=2.
 *
 * @param {Array<number>} closePrices - Chronological close prices.
 * @param {number} [period=20]
 * @param {number} [multiplier=2]
 * @returns {{
 *   middleBand: number|null,
 *   upperBand: number|null,
 *   lowerBand: number|null,
 *   bandwidth: number|null,
 *   percentB: number|null,
 *   isSqueeze: boolean
 * }}
 */
function calculateBollingerBands(closePrices, period = 20, multiplier = 2) {
  const result = {
    middleBand: null,
    upperBand: null,
    lowerBand: null,
    bandwidth: null,
    percentB: null,
    isSqueeze: false,
  };

  if (!Array.isArray(closePrices) || closePrices.length < period) {
    return result;
  }

  const window = closePrices.slice(closePrices.length - period);
  const currentPrice = closePrices[closePrices.length - 1];

  // Middle Band is simple moving average
  const sum = window.reduce((acc, v) => acc + (Number(v) || 0), 0);
  const mean = sum / period;

  // Standard deviation
  const variance = window.reduce((acc, v) => acc + Math.pow((Number(v) || 0) - mean, 2), 0) / period;
  const stdDev = Math.sqrt(variance);

  const upper = mean + multiplier * stdDev;
  const lower = mean - multiplier * stdDev;

  result.middleBand = Number(mean.toFixed(2));
  result.upperBand = Number(upper.toFixed(2));
  result.lowerBand = Number(lower.toFixed(2));

  if (mean > 0) {
    result.bandwidth = Number((((upper - lower) / mean) * 100).toFixed(2));
    result.isSqueeze = result.bandwidth < 5.0; // Bandwidth under 5% indicates volatility compression/squeeze
  }

  if (upper !== lower) {
    result.percentB = Number((((currentPrice - lower) / (upper - lower)) * 100).toFixed(2));
  }

  return result;
}

/**
 * Calculates Average True Range (ATR) for volatility and risk stop-loss sizing.
 *
 * @param {Array<{ high: number, low: number, close: number }>} candles - Chronological candles.
 * @param {number} [period=14]
 * @returns {number|null} Current ATR value.
 */
function calculateATR(candles, period = 14) {
  if (!Array.isArray(candles) || candles.length < period + 1) {
    return null;
  }

  const trueRanges = [];
  for (let i = 1; i < candles.length; i++) {
    const high = Number(candles[i].high !== undefined ? candles[i].high : (candles[i][2] || 0));
    const low = Number(candles[i].low !== undefined ? candles[i].low : (candles[i][3] || 0));
    const prevClose = Number(candles[i - 1].close !== undefined ? candles[i - 1].close : (candles[i - 1][4] || 0));

    const tr = Math.max(
      high - low,
      Math.abs(high - prevClose),
      Math.abs(low - prevClose)
    );
    trueRanges.push(tr);
  }

  if (trueRanges.length < period) {
    return null;
  }

  // Initial ATR is simple average of first 'period' TRs
  let atr = trueRanges.slice(0, period).reduce((a, b) => a + b, 0) / period;

  // Smoothed ATR for subsequent periods
  for (let i = period; i < trueRanges.length; i++) {
    atr = (atr * (period - 1) + trueRanges[i]) / period;
  }

  return Number(atr.toFixed(4));
}

/**
 * Evaluates the 200-Week Simple Moving Average (200W SMA - The Generational Bottom Indicator).
 *
 * @param {Array<number>} weeklyClosePrices - Weekly closing prices in chronological order.
 * @param {number} currentPrice - Current market asset price.
 * @returns {{
 *   sma200w: number|null,
 *   currentPrice: number,
 *   distancePct: number|null,
 *   isAtOrBelow200w: boolean,
 *   isApproaching200w: boolean,
 *   zone: 'GENERATIONAL_VALUE'|'APPROACHING_FLOOR'|'ABOVE_MACRO_AVERAGE'|'INSUFFICIENT_DATA'
 * }}
 */
function evaluate200WSMA(weeklyClosePrices, currentPrice) {
  const result = {
    sma200w: null,
    currentPrice: Number(currentPrice) || 0,
    distancePct: null,
    isAtOrBelow200w: false,
    isApproaching200w: false,
    zone: "INSUFFICIENT_DATA",
    candleCount: Array.isArray(weeklyClosePrices) ? weeklyClosePrices.length : 0,
    requiredCount: 200,
    reason: Array.isArray(weeklyClosePrices) && weeklyClosePrices.length < 200
      ? `Insufficient history: ${weeklyClosePrices.length}/200 weekly candles`
      : null,
  };

  if (!Array.isArray(weeklyClosePrices) || weeklyClosePrices.length < 200) {
    return result;
  }

  const sma = calculateSMA(weeklyClosePrices, 200);
  if (sma === null || isNaN(sma)) {
    return result;
  }

  result.sma200w = Number(sma.toFixed(2));
  const diffPct = ((result.currentPrice - sma) / sma) * 100;
  result.distancePct = Number(diffPct.toFixed(2));

  if (result.currentPrice <= sma) {
    result.isAtOrBelow200w = true;
    result.zone = "GENERATIONAL_VALUE";
  } else if (diffPct <= 7.5) {
    result.isApproaching200w = true;
    result.zone = "APPROACHING_FLOOR";
  } else {
    result.zone = "ABOVE_MACRO_AVERAGE";
  }

  return result;
}

/**
 * Computes rolling Simple Moving Average (SMA) series.
 *
 * @param {Array<number>} values - Chronological numbers.
 * @param {number} period - SMA lookback period.
 * @returns {Array<number|null>}
 */
function calculateRollingSMA(values, period) {
  if (!Array.isArray(values) || values.length === 0 || period <= 0) {
    return [];
  }
  const out = new Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += Number(values[i]) || 0;
    if (i >= period) {
      sum -= Number(values[i - period]) || 0;
    }
    if (i >= period - 1) {
      out[i] = sum / period;
    }
  }
  return out;
}

/**
 * Computes rolling Wilder RSI series.
 *
 * @param {Array<number>} closePrices - Chronological closing prices.
 * @param {number} [period=14] - RSI period.
 * @returns {Array<number|null>}
 */
function calculateRollingRSI(closePrices, period = 14) {
  if (!Array.isArray(closePrices) || closePrices.length === 0) return [];
  const out = new Array(closePrices.length).fill(null);
  if (closePrices.length < period + 1) return out;

  let totalGain = 0;
  let totalLoss = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closePrices[i] - closePrices[i - 1];
    if (diff > 0) totalGain += diff;
    else totalLoss += Math.abs(diff);
  }

  let avgGain = totalGain / period;
  let avgLoss = totalLoss / period;
  out[period] = avgLoss === 0 ? 100 : avgGain === 0 ? 0 : Number((100 - 100 / (1 + avgGain / avgLoss)).toFixed(2));

  for (let i = period + 1; i < closePrices.length; i++) {
    const diff = closePrices[i] - closePrices[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;

    if (avgLoss === 0) out[i] = 100;
    else if (avgGain === 0) out[i] = 0;
    else out[i] = Number((100 - 100 / (1 + avgGain / avgLoss)).toFixed(2));
  }

  return out;
}

/**
 * Computes rolling MACD (macdLine, signalLine, histogram) series.
 *
 * @param {Array<number>} closePrices - Chronological closing prices.
 * @param {number} [fastPeriod=12]
 * @param {number} [slowPeriod=26]
 * @param {number} [signalPeriod=9]
 * @returns {{ macdLine: Array<number|null>, signalLine: Array<number|null>, histogram: Array<number|null> }}
 */
function calculateRollingMACD(closePrices, fastPeriod = 12, slowPeriod = 26, signalPeriod = 9) {
  const n = Array.isArray(closePrices) ? closePrices.length : 0;
  const macdLine = new Array(n).fill(null);
  const signalLine = new Array(n).fill(null);
  const histogram = new Array(n).fill(null);
  if (n < slowPeriod + signalPeriod) {
    return { macdLine, signalLine, histogram };
  }

  const fastEma = calculateEMA(closePrices, fastPeriod);
  const slowEma = calculateEMA(closePrices, slowPeriod);
  const validMacd = [];
  const validIndices = [];

  for (let i = 0; i < n; i++) {
    if (fastEma[i] !== null && slowEma[i] !== null) {
      const m = fastEma[i] - slowEma[i];
      macdLine[i] = Number(m.toFixed(4));
      validMacd.push(m);
      validIndices.push(i);
    }
  }

  const sigEma = calculateEMA(validMacd, signalPeriod);
  for (let j = 0; j < validIndices.length; j++) {
    if (sigEma[j] !== null) {
      const idx = validIndices[j];
      signalLine[idx] = Number(sigEma[j].toFixed(4));
      histogram[idx] = Number((validMacd[j] - sigEma[j]).toFixed(4));
    }
  }

  return { macdLine, signalLine, histogram };
}

/**
 * Computes rolling Bollinger Bands series.
 *
 * @param {Array<number>} closePrices - Chronological closing prices.
 * @param {number} [period=20]
 * @param {number} [multiplier=2]
 * @returns {Array<{ middle: number, upper: number, lower: number } | null>}
 */
function calculateRollingBollingerBands(closePrices, period = 20, multiplier = 2) {
  if (!Array.isArray(closePrices) || closePrices.length === 0) return [];
  const out = new Array(closePrices.length).fill(null);

  for (let i = period - 1; i < closePrices.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      sum += Number(closePrices[j]) || 0;
    }
    const mean = sum / period;
    let sqSum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      sqSum += Math.pow((Number(closePrices[j]) || 0) - mean, 2);
    }
    const stdDev = Math.sqrt(sqSum / period);
    out[i] = {
      middle: Number(mean.toFixed(4)),
      upper: Number((mean + multiplier * stdDev).toFixed(4)),
      lower: Number((mean - multiplier * stdDev).toFixed(4)),
    };
  }

  return out;
}

/**
 * Computes rolling Wilder Average True Range (ATR) series.
 *
 * @param {Array<{ high: number, low: number, close: number }>} candles
 * @param {number} [period=14]
 * @returns {Array<number|null>}
 */
function calculateRollingATR(candles, period = 14) {
  if (!Array.isArray(candles) || candles.length === 0) return [];
  const out = new Array(candles.length).fill(null);
  if (candles.length < period + 1) return out;

  const trs = [0];
  for (let i = 1; i < candles.length; i++) {
    const high = Number(candles[i].high ?? candles[i][2] ?? 0);
    const low = Number(candles[i].low ?? candles[i][3] ?? 0);
    const prevClose = Number(candles[i - 1].close ?? candles[i - 1][4] ?? 0);
    trs.push(Math.max(high - low, Math.abs(high - prevClose), Math.abs(low - prevClose)));
  }

  let atr = 0;
  for (let i = 1; i <= period; i++) {
    atr += trs[i];
  }
  atr /= period;
  out[period] = Number(atr.toFixed(4));

  for (let i = period + 1; i < candles.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
    out[i] = Number(atr.toFixed(4));
  }

  return out;
}

/**
 * Computes rolling SuperTrend series (`#12 SuperTrend + 150 EMA` / `#42 Breakout Zone`).
 *
 * @param {Array<{ high: number, low: number, close: number }>} candles
 * @param {number} [atrPeriod=10]
 * @param {number} [multiplier=3.0]
 * @returns {Array<{ value: number, direction: 'UP'|'DOWN' } | null>}
 */
function calculateRollingSuperTrend(candles, atrPeriod = 10, multiplier = 3.0) {
  if (!Array.isArray(candles) || candles.length === 0) return [];
  const out = new Array(candles.length).fill(null);
  const atrSeries = calculateRollingATR(candles, atrPeriod);

  let prevFinalUpper = null;
  let prevFinalLower = null;
  let prevDirection = 'UP';

  for (let i = 0; i < candles.length; i++) {
    const atr = atrSeries[i];
    if (atr === null) continue;

    const high = Number(candles[i].high ?? candles[i][2] ?? 0);
    const low = Number(candles[i].low ?? candles[i][3] ?? 0);
    const close = Number(candles[i].close ?? candles[i][4] ?? 0);
    const prevClose = i > 0 ? Number(candles[i - 1].close ?? candles[i - 1][4] ?? close) : close;

    const hl2 = (high + low) / 2;
    const basicUpper = hl2 + multiplier * atr;
    const basicLower = hl2 - multiplier * atr;

    const finalUpper =
      prevFinalUpper === null || basicUpper < prevFinalUpper || prevClose > prevFinalUpper
        ? basicUpper
        : prevFinalUpper;
    const finalLower =
      prevFinalLower === null || basicLower > prevFinalLower || prevClose < prevFinalLower
        ? basicLower
        : prevFinalLower;

    let direction = prevDirection;
    if (prevDirection === 'UP' && close < finalLower) {
      direction = 'DOWN';
    } else if (prevDirection === 'DOWN' && close > finalUpper) {
      direction = 'UP';
    }

    const value = direction === 'UP' ? finalLower : finalUpper;
    out[i] = {
      value: Number(value.toFixed(4)),
      direction,
    };

    prevFinalUpper = finalUpper;
    prevFinalLower = finalLower;
    prevDirection = direction;
  }

  return out;
}

/**
 * Computes rolling Average Directional Index (ADX) series (`#14 BB + RSI + ADX`).
 *
 * @param {Array<{ high: number, low: number, close: number }>} candles
 * @param {number} [period=14]
 * @returns {Array<number|null>}
 */
function calculateRollingADX(candles, period = 14) {
  if (!Array.isArray(candles) || candles.length === 0) return [];
  const out = new Array(candles.length).fill(null);
  if (candles.length < period * 2 + 1) return out;

  const trList = [0];
  const plusDmList = [0];
  const minusDmList = [0];

  for (let i = 1; i < candles.length; i++) {
    const high = Number(candles[i].high ?? candles[i][2] ?? 0);
    const low = Number(candles[i].low ?? candles[i][3] ?? 0);
    const prevHigh = Number(candles[i - 1].high ?? candles[i - 1][2] ?? 0);
    const prevLow = Number(candles[i - 1].low ?? candles[i - 1][3] ?? 0);
    const prevClose = Number(candles[i - 1].close ?? candles[i - 1][4] ?? 0);

    const tr = Math.max(high - low, Math.abs(high - prevClose), Math.abs(low - prevClose));
    const upMove = high - prevHigh;
    const downMove = prevLow - low;

    trList.push(tr);
    plusDmList.push(upMove > downMove && upMove > 0 ? upMove : 0);
    minusDmList.push(downMove > upMove && downMove > 0 ? downMove : 0);
  }

  let smoothTr = 0;
  let smoothPlusDm = 0;
  let smoothMinusDm = 0;
  for (let i = 1; i <= period; i++) {
    smoothTr += trList[i];
    smoothPlusDm += plusDmList[i];
    smoothMinusDm += minusDmList[i];
  }

  const dxValues = [];
  for (let i = period; i < candles.length; i++) {
    if (i > period) {
      smoothTr = smoothTr - smoothTr / period + trList[i];
      smoothPlusDm = smoothPlusDm - smoothPlusDm / period + plusDmList[i];
      smoothMinusDm = smoothMinusDm - smoothMinusDm / period + minusDmList[i];
    }

    const plusDi = smoothTr > 0 ? (100 * smoothPlusDm) / smoothTr : 0;
    const minusDi = smoothTr > 0 ? (100 * smoothMinusDm) / smoothTr : 0;
    const diSum = plusDi + minusDi;
    const dx = diSum > 0 ? (100 * Math.abs(plusDi - minusDi)) / diSum : 0;
    dxValues.push({ idx: i, dx });
  }

  if (dxValues.length < period) return out;
  let adx = 0;
  for (let j = 0; j < period; j++) {
    adx += dxValues[j].dx;
  }
  adx /= period;
  out[dxValues[period - 1].idx] = Number(adx.toFixed(2));

  for (let j = period; j < dxValues.length; j++) {
    adx = (adx * (period - 1) + dxValues[j].dx) / period;
    out[dxValues[j].idx] = Number(adx.toFixed(2));
  }

  return out;
}

/**
 * Computes rolling Commodity Channel Index (CCI) series.
 *
 * @param {Array<{ high: number, low: number, close: number }>} candles
 * @param {number} [period=20]
 * @returns {Array<number|null>}
 */
function calculateRollingCCI(candles, period = 20) {
  if (!Array.isArray(candles) || candles.length === 0) return [];
  const out = new Array(candles.length).fill(null);
  const tps = candles.map((c) => {
    const high = Number(c.high ?? c[2] ?? 0);
    const low = Number(c.low ?? c[3] ?? 0);
    const close = Number(c.close ?? c[4] ?? 0);
    return (high + low + close) / 3;
  });

  for (let i = period - 1; i < tps.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += tps[j];
    const smaTp = sum / period;
    let meanDev = 0;
    for (let j = i - period + 1; j <= i; j++) meanDev += Math.abs(tps[j] - smaTp);
    meanDev /= period;
    out[i] = meanDev > 0 ? Number(((tps[i] - smaTp) / (0.015 * meanDev)).toFixed(2)) : 0;
  }
  return out;
}

/**
 * Computes rolling RSIOMA (RSI of an EMA-smoothed close series).
 *
 * @param {Array<number>} closePrices
 * @param {number} [emaPeriod=14]
 * @param {number} [rsiPeriod=14]
 * @returns {Array<number|null>}
 */
function calculateRollingRSIOMA(closePrices, emaPeriod = 14, rsiPeriod = 14) {
  if (!Array.isArray(closePrices) || closePrices.length === 0) return [];
  const ema = calculateEMA(closePrices, emaPeriod);
  const cleanEma = ema.map((v, idx) => (v !== null ? v : closePrices[idx]));
  const rsiOfEma = calculateRollingRSI(cleanEma, rsiPeriod);
  for (let i = 0; i < Math.min(emaPeriod, rsiOfEma.length); i++) {
    rsiOfEma[i] = null;
  }
  return rsiOfEma;
}

/**
 * Computes rolling Stochastic Oscillator (%K, %D).
 *
 * @param {Array<{ high: number, low: number, close: number }>} candles
 * @param {number} [kPeriod=14]
 * @param {number} [dPeriod=3]
 * @returns {Array<{ k: number, d: number } | null>}
 */
function calculateRollingStochastic(candles, kPeriod = 14, dPeriod = 3) {
  if (!Array.isArray(candles) || candles.length === 0) return [];
  const kSeries = new Array(candles.length).fill(null);
  const out = new Array(candles.length).fill(null);

  for (let i = kPeriod - 1; i < candles.length; i++) {
    let highest = -Infinity;
    let lowest = Infinity;
    for (let j = i - kPeriod + 1; j <= i; j++) {
      const high = Number(candles[j].high ?? candles[j][2] ?? 0);
      const low = Number(candles[j].low ?? candles[j][3] ?? 0);
      if (high > highest) highest = high;
      if (low < lowest) lowest = low;
    }
    const close = Number(candles[i].close ?? candles[i][4] ?? 0);
    const range = highest - lowest;
    kSeries[i] = range > 0 ? ((close - lowest) / range) * 100 : 50;
  }

  for (let i = kPeriod - 1 + dPeriod - 1; i < candles.length; i++) {
    let sum = 0;
    for (let j = i - dPeriod + 1; j <= i; j++) sum += kSeries[j] ?? 50;
    out[i] = {
      k: Number((kSeries[i] ?? 50).toFixed(2)),
      d: Number((sum / dPeriod).toFixed(2)),
    };
  }
  return out;
}

/**
 * Computes rolling Stochastic RSI (0-100).
 *
 * @param {Array<number>} closePrices
 * @param {number} [rsiPeriod=14]
 * @param {number} [stochPeriod=14]
 * @returns {Array<number|null>}
 */
function calculateRollingStochRSI(closePrices, rsiPeriod = 14, stochPeriod = 14) {
  const rsi = calculateRollingRSI(closePrices, rsiPeriod);
  const out = new Array(closePrices.length).fill(null);
  for (let i = rsiPeriod + stochPeriod - 1; i < rsi.length; i++) {
    let minR = Infinity;
    let maxR = -Infinity;
    for (let j = i - stochPeriod + 1; j <= i; j++) {
      const val = rsi[j];
      if (val === null) continue;
      if (val < minR) minR = val;
      if (val > maxR) maxR = val;
    }
    if (maxR > minR && rsi[i] !== null) {
      out[i] = Number((((rsi[i] - minR) / (maxR - minR)) * 100).toFixed(2));
    } else if (rsi[i] !== null) {
      out[i] = 50;
    }
  }
  return out;
}

/**
 * Computes rolling Parabolic SAR (PSAR) series.
 *
 * @param {Array<{ high: number, low: number, close: number }>} candles
 * @param {number} [step=0.02]
 * @param {number} [maxStep=0.2]
 * @returns {Array<{ sar: number, trend: 'UP'|'DOWN' } | null>}
 */
function calculateRollingPSAR(candles, step = 0.02, maxStep = 0.2) {
  if (!Array.isArray(candles) || candles.length < 2) return [];
  const out = new Array(candles.length).fill(null);

  let isUp = Number(candles[1].close ?? candles[1][4] ?? 0) >= Number(candles[0].close ?? candles[0][4] ?? 0);
  let af = step;
  let ep = isUp ? Number(candles[0].high ?? candles[0][2] ?? 0) : Number(candles[0].low ?? candles[0][3] ?? 0);
  let sar = isUp ? Number(candles[0].low ?? candles[0][3] ?? 0) : Number(candles[0].high ?? candles[0][2] ?? 0);

  out[0] = { sar: Number(sar.toFixed(4)), trend: isUp ? "UP" : "DOWN" };

  for (let i = 1; i < candles.length; i++) {
    const high = Number(candles[i].high ?? candles[i][2] ?? 0);
    const low = Number(candles[i].low ?? candles[i][3] ?? 0);
    const prevLow = Number(candles[i - 1].low ?? candles[i - 1][3] ?? low);
    const prevHigh = Number(candles[i - 1].high ?? candles[i - 1][2] ?? high);

    sar = sar + af * (ep - sar);

    if (isUp) {
      sar = Math.min(sar, prevLow, low);
      if (low < sar) {
        isUp = false;
        sar = ep;
        ep = low;
        af = step;
      } else if (high > ep) {
        ep = high;
        af = Math.min(maxStep, af + step);
      }
    } else {
      sar = Math.max(sar, prevHigh, high);
      if (high > sar) {
        isUp = true;
        sar = ep;
        ep = high;
        af = step;
      } else if (low < ep) {
        ep = low;
        af = Math.min(maxStep, af + step);
      }
    }

    out[i] = { sar: Number(sar.toFixed(4)), trend: isUp ? "UP" : "DOWN" };
  }

  return out;
}

/**
 * Computes rolling Keltner Channels (EMA +/- ATR * multiplier).
 *
 * @param {Array<{ high: number, low: number, close: number }>} candles
 * @param {number} [emaPeriod=20]
 * @param {number} [atrPeriod=10]
 * @param {number} [multiplier=2.0]
 * @returns {Array<{ middle: number, upper: number, lower: number } | null>}
 */
function calculateRollingKeltnerChannels(candles, emaPeriod = 20, atrPeriod = 10, multiplier = 2.0) {
  if (!Array.isArray(candles) || candles.length === 0) return [];
  const closes = candles.map((c) => Number(c.close ?? c[4] ?? 0));
  const ema = calculateEMA(closes, emaPeriod);
  const atr = calculateRollingATR(candles, atrPeriod);
  const out = new Array(candles.length).fill(null);

  for (let i = 0; i < candles.length; i++) {
    if (ema[i] !== null && atr[i] !== null) {
      out[i] = {
        middle: Number(ema[i].toFixed(4)),
        upper: Number((ema[i] + multiplier * atr[i]).toFixed(4)),
        lower: Number((ema[i] - multiplier * atr[i]).toFixed(4)),
      };
    }
  }
  return out;
}

/**
 * Computes rolling Guppy Multiple Moving Averages (GMMA: Fast 3-15 average vs Slow 30-60 average).
 *
 * @param {Array<number>} closePrices
 * @returns {Array<{ fastAvg: number, slowAvg: number, bullishRibbon: boolean } | null>}
 */
function calculateRollingGMMA(closePrices) {
  if (!Array.isArray(closePrices) || closePrices.length === 0) return [];
  const fastPeriods = [3, 5, 8, 10, 12, 15];
  const slowPeriods = [30, 35, 40, 45, 50, 60];
  const fastEmas = fastPeriods.map((p) => calculateEMA(closePrices, p));
  const slowEmas = slowPeriods.map((p) => calculateEMA(closePrices, Math.min(p, Math.max(10, closePrices.length - 2))));

  const out = new Array(closePrices.length).fill(null);
  for (let i = 0; i < closePrices.length; i++) {
    if (fastEmas.some((arr) => arr[i] === null) || slowEmas.some((arr) => arr[i] === null)) {
      continue;
    }
    const fastAvg = fastEmas.reduce((acc, arr) => acc + arr[i], 0) / fastEmas.length;
    const slowAvg = slowEmas.reduce((acc, arr) => acc + arr[i], 0) / slowEmas.length;
    out[i] = {
      fastAvg: Number(fastAvg.toFixed(4)),
      slowAvg: Number(slowAvg.toFixed(4)),
      bullishRibbon: fastAvg > slowAvg,
    };
  }
  return out;
}

/**
 * Detects Bullish and Bearish Engulfing candlestick patterns.
 *
 * @param {Array<{ open: number, close: number }>} candles
 * @returns {Array<'BULLISH_ENGULFING'|'BEARISH_ENGULFING'|null>}
 */
function detectEngulfingPatterns(candles) {
  if (!Array.isArray(candles) || candles.length === 0) return [];
  const out = new Array(candles.length).fill(null);
  for (let i = 1; i < candles.length; i++) {
    const prevOpen = Number(candles[i - 1].open ?? candles[i - 1][1] ?? 0);
    const prevClose = Number(candles[i - 1].close ?? candles[i - 1][4] ?? 0);
    const open = Number(candles[i].open ?? candles[i][1] ?? 0);
    const close = Number(candles[i].close ?? candles[i][4] ?? 0);

    const prevRed = prevClose < prevOpen;
    const prevGreen = prevClose > prevOpen;
    const currGreen = close > open;
    const currRed = close < open;

    if (prevRed && currGreen && open <= prevClose && close >= prevOpen) {
      out[i] = "BULLISH_ENGULFING";
    } else if (prevGreen && currRed && open >= prevClose && close <= prevOpen) {
      out[i] = "BEARISH_ENGULFING";
    }
  }
  return out;
}

/**
 * Computes rolling QFL Base support levels and crack percentage below base (`#43 QFL 3C Scalper`).
 *
 * @param {Array<{ low: number, close: number }>} candles
 * @param {number} [lookback=20]
 * @returns {Array<{ baseLevel: number, crackPct: number } | null>}
 */
function calculateRollingQFLBases(candles, lookback = 20) {
  if (!Array.isArray(candles) || candles.length === 0) return [];
  const out = new Array(candles.length).fill(null);
  for (let i = lookback; i < candles.length; i++) {
    let baseLevel = Infinity;
    for (let j = i - lookback; j < i; j++) {
      const low = Number(candles[j].low ?? candles[j][3] ?? 0);
      if (low > 0 && low < baseLevel) baseLevel = low;
    }
    const close = Number(candles[i].close ?? candles[i][4] ?? 0);
    const crackPct = baseLevel > 0 && baseLevel < Infinity ? ((baseLevel - close) / baseLevel) * 100 : 0;
    out[i] = {
      baseLevel: Number(baseLevel.toFixed(4)),
      crackPct: Number(crackPct.toFixed(2)),
    };
  }
  return out;
}

/**
 * Computes Classic Pivot Points (P, R1, S1) from the previous bar (`#29`, `#30`, `#31`).
 *
 * @param {Array<{ high: number, low: number, close: number }>} candles
 * @returns {Array<{ pivot: number, r1: number, s1: number } | null>}
 */
function calculateRollingPivotPoints(candles) {
  if (!Array.isArray(candles) || candles.length === 0) return [];
  const out = new Array(candles.length).fill(null);
  for (let i = 1; i < candles.length; i++) {
    const prevHigh = Number(candles[i - 1].high ?? candles[i - 1][2] ?? 0);
    const prevLow = Number(candles[i - 1].low ?? candles[i - 1][3] ?? 0);
    const prevClose = Number(candles[i - 1].close ?? candles[i - 1][4] ?? 0);
    const pivot = (prevHigh + prevLow + prevClose) / 3;
    const r1 = 2 * pivot - prevLow;
    const s1 = 2 * pivot - prevHigh;
    out[i] = {
      pivot: Number(pivot.toFixed(4)),
      r1: Number(r1.toFixed(4)),
      s1: Number(s1.toFixed(4)),
    };
  }
  return out;
}

/**
 * Computes Awesome Oscillator (`SMA(5) - SMA(34)` of median price `(H+L)/2`) (`#10 Neptune`).
 *
 * @param {Array<{ high: number, low: number }>} candles
 * @returns {Array<number|null>}
 */
function calculateRollingAwesomeOscillator(candles) {
  if (!Array.isArray(candles) || candles.length === 0) return [];
  const medians = candles.map((c) => {
    const h = Number(c.high ?? c[2] ?? 0);
    const l = Number(c.low ?? c[3] ?? 0);
    return (h + l) / 2;
  });
  const sma5 = calculateRollingSMA(medians, 5);
  const sma34 = calculateRollingSMA(medians, Math.min(34, Math.max(10, medians.length - 2)));
  return medians.map((_, i) =>
    sma5[i] !== null && sma34[i] !== null ? Number((sma5[i] - sma34[i]).toFixed(4)) : null
  );
}

/**
 * Computes Least Squares Moving Average (LSMA) via linear regression endpoint (`#22`).
 *
 * @param {Array<number>} closePrices
 * @param {number} [period=25]
 * @returns {Array<number|null>}
 */
function calculateRollingLSMA(closePrices, period = 25) {
  if (!Array.isArray(closePrices) || closePrices.length === 0) return [];
  const out = new Array(closePrices.length).fill(null);
  const p = Math.min(period, Math.max(5, closePrices.length - 1));

  for (let i = p - 1; i < closePrices.length; i++) {
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumXX = 0;
    for (let k = 0; k < p; k++) {
      const y = Number(closePrices[i - p + 1 + k]) || 0;
      sumX += k;
      sumY += y;
      sumXY += k * y;
      sumXX += k * k;
    }
    const denom = p * sumXX - sumX * sumX;
    const slope = denom !== 0 ? (p * sumXY - sumX * sumY) / denom : 0;
    const intercept = (sumY - slope * sumX) / p;
    out[i] = Number((intercept + slope * (p - 1)).toFixed(4));
  }
  return out;
}

/**
 * Computes Gann HiLo Activator (`#22 Extreme Scalping Modified`).
 *
 * @param {Array<{ high: number, low: number, close: number }>} candles
 * @param {number} [period=10]
 * @returns {Array<{ value: number, trend: 'UP'|'DOWN' } | null>}
 */
function calculateRollingGannHiLo(candles, period = 10) {
  if (!Array.isArray(candles) || candles.length === 0) return [];
  const highs = candles.map((c) => Number(c.high ?? c[2] ?? 0));
  const lows = candles.map((c) => Number(c.low ?? c[3] ?? 0));
  const smaHigh = calculateRollingSMA(highs, period);
  const smaLow = calculateRollingSMA(lows, period);
  const out = new Array(candles.length).fill(null);

  let trend = "UP";
  for (let i = 1; i < candles.length; i++) {
    if (smaHigh[i - 1] === null || smaLow[i - 1] === null) continue;
    const close = Number(candles[i].close ?? candles[i][4] ?? 0);
    if (close > smaHigh[i - 1]) trend = "UP";
    else if (close < smaLow[i - 1]) trend = "DOWN";
    out[i] = {
      value: Number((trend === "UP" ? smaLow[i] ?? close : smaHigh[i] ?? close).toFixed(4)),
      trend,
    };
  }
  return out;
}

/**
 * Computes Williams %R oscillator (-100 to 0) (`#30 Williams Trade Modified`).
 *
 * @param {Array<{ high: number, low: number, close: number }>} candles
 * @param {number} [period=14]
 * @returns {Array<number|null>}
 */
function calculateRollingWilliamsR(candles, period = 14) {
  if (!Array.isArray(candles) || candles.length === 0) return [];
  const out = new Array(candles.length).fill(null);
  for (let i = period - 1; i < candles.length; i++) {
    let hh = -Infinity;
    let ll = Infinity;
    for (let j = i - period + 1; j <= i; j++) {
      const h = Number(candles[j].high ?? candles[j][2] ?? 0);
      const l = Number(candles[j].low ?? candles[j][3] ?? 0);
      if (h > hh) hh = h;
      if (l < ll) ll = l;
    }
    const close = Number(candles[i].close ?? candles[i][4] ?? 0);
    out[i] = hh > ll ? Number((((hh - close) / (hh - ll)) * -100).toFixed(2)) : -50;
  }
  return out;
}

/**
 * Detects Tom Demark-style swing high/low trendline breakouts (`#38 Tom Demark FX System`).
 *
 * @param {Array<{ high: number, low: number, close: number }>} candles
 * @param {number} [lookback=5]
 * @returns {Array<{ bullBreak: boolean, bearBreak: boolean } | null>}
 */
function calculateRollingTomDemarkBreak(candles, lookback = 5) {
  if (!Array.isArray(candles) || candles.length === 0) return [];
  const out = new Array(candles.length).fill(null);
  for (let i = lookback; i < candles.length; i++) {
    let swingHigh = -Infinity;
    let swingLow = Infinity;
    for (let j = i - lookback; j < i; j++) {
      const h = Number(candles[j].high ?? candles[j][2] ?? 0);
      const l = Number(candles[j].low ?? candles[j][3] ?? 0);
      if (h > swingHigh) swingHigh = h;
      if (l < swingLow) swingLow = l;
    }
    const close = Number(candles[i].close ?? candles[i][4] ?? 0);
    out[i] = {
      bullBreak: close > swingHigh,
      bearBreak: close < swingLow,
    };
  }
  return out;
}

module.exports = {
  calculateRSI,
  calculateSMA,
  calculateEMA,
  calculateMACD,
  calculateBollingerBands,
  calculateATR,
  evaluate200WSMA,
  evaluateSMACross,
  evaluateVolumeSpike,
  computeIndicatorsFromCandles,
  calculateRollingSMA,
  calculateRollingRSI,
  calculateRollingMACD,
  calculateRollingBollingerBands,
  calculateRollingATR,
  calculateRollingSuperTrend,
  calculateRollingADX,
  calculateRollingCCI,
  calculateRollingRSIOMA,
  calculateRollingStochastic,
  calculateRollingStochRSI,
  calculateRollingPSAR,
  calculateRollingKeltnerChannels,
  calculateRollingGMMA,
  detectEngulfingPatterns,
  calculateRollingQFLBases,
  calculateRollingPivotPoints,
  calculateRollingAwesomeOscillator,
  calculateRollingLSMA,
  calculateRollingGannHiLo,
  calculateRollingWilliamsR,
  calculateRollingTomDemarkBreak,
};
