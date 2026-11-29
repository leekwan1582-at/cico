/**
 * @file Gunbot Quant (GQ) Strategy & Backtesting Engine Unit & Route Integration Tests
 * @description Verifies rolling indicators (SuperTrend, ADX, BB, RSI, MACD),
 * all 8 Phase 1 Gunbot Quant strategies, multi-strategy comparison, and Express REST endpoints.
 */

const { describe, it, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const http = require("http");

const indicatorService = require("../services/indicatorService");
const backtestService = require("../services/backtestService");
const authService = require("../services/authService");
const pool = require("../config/db");
const app = require("../index");

describe("Phase 1 – Gunbot Quant Indicators, Backtest Engine & REST API", () => {
  const sampleCandles = backtestService.synthesizeFallbackCandles(60000, 120, "1d");

  it("computes rolling SuperTrend, ADX, Bollinger Bands, RSI, and MACD without errors", () => {
    const closes = sampleCandles.map((c) => c.close);
    const st = indicatorService.calculateRollingSuperTrend(sampleCandles, 10, 3.0);
    const adx = indicatorService.calculateRollingADX(sampleCandles, 14);
    const bb = indicatorService.calculateRollingBollingerBands(closes, 20, 2);
    const rsi = indicatorService.calculateRollingRSI(closes, 14);
    const macd = indicatorService.calculateRollingMACD(closes, 12, 26, 9);

    assert.equal(st.length, sampleCandles.length);
    assert.ok(["UP", "DOWN"].includes(st[st.length - 1].direction));
    assert.equal(adx.length, sampleCandles.length);
    assert.ok(typeof adx[adx.length - 1] === "number");
    assert.ok(bb[bb.length - 1].upper > bb[bb.length - 1].lower);
    assert.ok(rsi[rsi.length - 1] >= 0 && rsi[rsi.length - 1] <= 100);
    assert.ok(macd.histogram[macd.histogram.length - 1] !== null);

    // Phase 2 indicators
    const cci = indicatorService.calculateRollingCCI(sampleCandles, 20);
    const rsioma = indicatorService.calculateRollingRSIOMA(closes, 14, 14);
    const stoch = indicatorService.calculateRollingStochastic(sampleCandles, 14, 3);
    const stochRsi = indicatorService.calculateRollingStochRSI(closes, 14, 14);
    const psar = indicatorService.calculateRollingPSAR(sampleCandles, 0.02, 0.2);
    const kc = indicatorService.calculateRollingKeltnerChannels(sampleCandles, 20, 10, 2.0);
    const gmma = indicatorService.calculateRollingGMMA(closes);
    const patterns = indicatorService.detectEngulfingPatterns(sampleCandles);
    const qfl = indicatorService.calculateRollingQFLBases(sampleCandles, 20);

    assert.equal(cci.length, sampleCandles.length);
    assert.ok(typeof cci[cci.length - 1] === "number");
    assert.ok(typeof rsioma[rsioma.length - 1] === "number");
    assert.ok(stoch[stoch.length - 1].k >= 0 && stoch[stoch.length - 1].k <= 100);
    assert.ok(stochRsi[stochRsi.length - 1] >= 0 && stochRsi[stochRsi.length - 1] <= 100);
    assert.ok(["UP", "DOWN"].includes(psar[psar.length - 1].trend));
    assert.ok(kc[kc.length - 1].upper > kc[kc.length - 1].lower);
    assert.equal(typeof gmma[gmma.length - 1].bullishRibbon, "boolean");
    assert.equal(patterns.length, sampleCandles.length);
    assert.ok(qfl[qfl.length - 1].baseLevel > 0);

    // Phase 3 indicators
    const pivots = indicatorService.calculateRollingPivotPoints(sampleCandles);
    const ao = indicatorService.calculateRollingAwesomeOscillator(sampleCandles);
    const lsma = indicatorService.calculateRollingLSMA(closes, 25);
    const gann = indicatorService.calculateRollingGannHiLo(sampleCandles, 10);
    const wr = indicatorService.calculateRollingWilliamsR(sampleCandles, 14);
    const td = indicatorService.calculateRollingTomDemarkBreak(sampleCandles, 5);

    assert.ok(pivots[pivots.length - 1].r1 > pivots[pivots.length - 1].s1);
    assert.ok(typeof ao[ao.length - 1] === "number");
    assert.ok(lsma[lsma.length - 1] > 0);
    assert.ok(["UP", "DOWN"].includes(gann[gann.length - 1].trend));
    assert.ok(wr[wr.length - 1] >= -100 && wr[wr.length - 1] <= 0);
    assert.equal(typeof td[td.length - 1].bullBreak, "boolean");
  });

  it("simulates all 40 Phase 1-3 Gunbot Quant strategies (including 15m & Custom Rule DSL) and computes 15+ KPI metrics", () => {
    const asset = { id: 1, symbol: "BTC/USDT", last_d1_close: 65000 };
    for (const def of backtestService.STRATEGIES_CATALOG) {
      const res = backtestService.simulateSingleAssetBacktest(
        {
          strategy_code: def.code,
          timeframe: "1d",
          initial_capital: 10000,
          position_size_pct: 25,
          fee_pct: 0.1,
          slippage_pct: 0.05,
          take_profit_pct: 6,
          stop_loss_pct: 3.5,
        },
        asset,
        sampleCandles
      );

      assert.equal(res.strategyCode, def.code);
      assert.equal(res.metrics.initialCapital, 10000);
      assert.ok(typeof res.metrics.netRoiPct === "number");
      assert.ok(typeof res.metrics.maxDrawdownPct === "number");
      assert.ok(typeof res.metrics.sharpeRatio === "number");
      assert.ok(Array.isArray(res.equityCurve));
      assert.equal(res.equityCurve.length, sampleCandles.length);
    }
  });

  it("compares multiple strategies side-by-side and produces Gunbot Agents AI/deterministic review", async () => {
    const asset = { id: 1, symbol: "BTC/USDT", last_d1_close: 65000 };
    const comparison = backtestService.compareStrategies(
      { initial_capital: 10000, timeframe: "1d" },
      asset,
      sampleCandles,
      ["SPOT_GRID_ADVANCED", "SUPERTREND_150_EMA", "BB_RSI_ADX_MEAN_REV"]
    );

    assert.equal(comparison.length, 3);
    const review = await backtestService.analyzeBacktestWithAI(comparison[0]);
    assert.ok(typeof review.regimeFit === "string" && review.regimeFit.length > 10);
    assert.ok(typeof review.riskDiagnosis === "string" && review.riskDiagnosis.length > 10);
    assert.ok(typeof review.tuningSuggestion === "string" && review.tuningSuggestion.length > 10);
  });

  describe("REST API Endpoints (/api/strategies/* & /api/backtest/*)", () => {
    let server;
    let baseUrl;
    let originalPoolQuery;
    let authCookie;

    before(async () => {
      originalPoolQuery = pool.query;
      const token = authService.generateToken({
        id: 1,
        username: "leekwan",
        email: "leekwan@example.com",
        role: "ADMIN",
      });
      authCookie = `jwt_token=${token}`;

      await new Promise((resolve) => {
        server = http.createServer(app);
        server.listen(0, "127.0.0.1", () => {
          const { port } = server.address();
          baseUrl = `http://127.0.0.1:${port}`;
          resolve();
        });
      });
    });

    after(async () => {
      pool.query = originalPoolQuery;
      if (server) {
        await new Promise((resolve) => server.close(resolve));
      }
    });

    beforeEach(() => {
      pool.query = async (sql) => {
        if (sql.includes("FROM assets WHERE id = ?")) {
          return [[{ id: 1, symbol: "BTC/USDT", name: "Bitcoin", last_d1_close: 65000 }]];
        }
        if (sql.includes("FROM asset_ohlcv")) {
          return [[]];
        }
        if (sql.includes("FROM trading_strategies")) {
          return [[{ id: 10, user_id: 1, name: "SpotGrid 1D", strategy_code: "SPOT_GRID_ADVANCED", timeframe: "1d", params_json: "{}" }]];
        }
        if (sql.includes("INSERT INTO trading_strategies")) {
          return [{ insertId: 11 }];
        }
        if (sql.includes("DELETE FROM trading_strategies")) {
          return [{ affectedRows: 1 }];
        }
        if (sql.includes("FROM backtest_runs")) {
          return [[]];
        }
        if (sql.includes("INSERT INTO backtest_runs")) {
          return [{ insertId: 99 }];
        }
        return [[]];
      };
    });

    it("serves /api/strategies/catalog and CRUD for /api/strategies", async () => {
      const catResp = await fetch(`${baseUrl}/api/strategies/catalog`, {
        headers: { Cookie: authCookie },
      });
      assert.equal(catResp.status, 200);
      const catData = await catResp.json();
      assert.equal(catData.strategies.length, 40);

      const postResp = await fetch(`${baseUrl}/api/strategies`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: authCookie },
        body: JSON.stringify({
          name: "My SuperTrend Preset",
          strategy_code: "SUPERTREND_150_EMA",
          timeframe: "1d",
          params: { atr_period: 10, atr_multiplier: 3.0 },
        }),
      });
      assert.equal(postResp.status, 201);
      const postData = await postResp.json();
      assert.equal(postData.strategy.id, 11);

      const delResp = await fetch(`${baseUrl}/api/strategies/11`, {
        method: "DELETE",
        headers: { Cookie: authCookie },
      });
      assert.equal(delResp.status, 200);
    });

    it("executes POST /api/backtest/run and POST /api/backtest/compare", async () => {
      const runResp = await fetch(`${baseUrl}/api/backtest/run`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: authCookie },
        body: JSON.stringify({
          scope: "SINGLE_PAIR",
          asset_id: 1,
          exchange_id: 1,
          timeframe: "1d",
          lookback_candles: 90,
          initial_capital: 10000,
          strategy_code: "BB_RSI_ADX_MEAN_REV",
        }),
      });
      assert.equal(runResp.status, 200);
      const runData = await runResp.json();
      assert.equal(runData.success, true);
      assert.equal(runData.result.strategyCode, "BB_RSI_ADX_MEAN_REV");
      assert.ok(runData.result.aiComparison);

      const cmpResp = await fetch(`${baseUrl}/api/backtest/compare`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: authCookie },
        body: JSON.stringify({
          asset_id: 1,
          timeframe: "1d",
          initial_capital: 10000,
          strategy_codes: ["SPOT_GRID_ADVANCED", "CROSS_EMA_SYSTEM"],
        }),
      });
      assert.equal(cmpResp.status, 200);
      const cmpData = await cmpResp.json();
      assert.equal(cmpData.results.length, 2);
    });
  });
});
