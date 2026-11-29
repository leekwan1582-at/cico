/**
 * @file SPA REST API Unit & Integration Tests
 * @description Comprehensive unit and route integration tests for the React SPA JSON REST API
 * endpoints added in Step 2:
 * - /api/auth/login, /api/auth/register, /api/auth/logout, /api/auth/me
 * - /api/dashboard (Watchlist, Portfolio P/L enrichment, Alerts, Role-based user filtering)
 * - /api/alerts (GET, POST, PUT /:id, POST /:id/toggle, DELETE /:id) with IDOR & scope enforcement
 * - /api/assets (GET, POST, DELETE /:id) & /api/assets/:id/chart-data (volumeSeries)
 * - /api/profile (GET, POST, PUT)
 * - /api/refresh & /api/admin/reset (RBAC & production environment guard)
 * - CORS preflight & JSON 404 / error handling middleware
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

test('Step 2 SPA JSON REST API – Unit & Integration Test Suite', async (t) => {
  const pool = require('../config/db');
  const priceService = require('../services/priceService');
  const authService = require('../services/authService');
  const tokenService = require('../services/tokenService');
  const seedModule = require('../seed');
  const app = require('../index');

  const originalPoolQuery = pool.query;
  const originalGetConnection = pool.getConnection;
  const originalRefresh = priceService.refreshAllPrices;
  const originalVerifyPat = tokenService.verifyToken;
  const originalSeed = seedModule.seedDatabase;

  let server;
  let baseUrl;
  let queryLog = [];

  // Pre-compute known password hash/salt for deterministic login & password change tests
  const knownCreds = await authService.hashPassword('password123');

  // Generate session JWTs for Admin (id: 1) and Trader (id: 2)
  const adminUser = { id: 1, username: 'leekwan', email: 'leekwan@example.com', role: 'ADMIN' };
  const adminToken = authService.generateToken(adminUser);
  const adminHeaders = {
    Cookie: `jwt_token=${adminToken}`,
    Accept: 'application/json',
  };

  const traderUser = { id: 2, username: 'trader_sg', email: 'trader@example.com', role: 'TRADER' };
  const traderToken = authService.generateToken(traderUser);
  const traderHeaders = {
    Cookie: `jwt_token=${traderToken}`,
    Accept: 'application/json',
  };

  // In-memory state for mock DB queries
  let alertTriggeredState = false;
  let userWatchlists = new Map([
    [1, new Set([1, 2])],
    [2, new Set([1])],
  ]);

  const mockConnection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async query(sql, params) {
      return mockDb.query(sql, params);
    },
  };

  const mockDb = {
    async getConnection() {
      return mockConnection;
    },
    async query(sql, params) {
      queryLog.push({ sql, params });

      // Users queries
      if (sql.includes('FROM users WHERE (username = ? OR email = ?) AND id != ?')) {
        const [uname] = params;
        if (uname === 'taken_user') {
          return [[{ id: 99 }]];
        }
        return [[]];
      }
      if (sql.includes('FROM users WHERE username = ? OR email = ?')) {
        const u = params && params[0];
        if (u === 'leekwan' || u === 'leekwan@example.com') {
          return [[{
            id: 1,
            username: 'leekwan',
            email: 'leekwan@example.com',
            password_hash: knownCreds.hash,
            password_salt: knownCreds.salt,
            role: 'ADMIN',
          }]];
        }
        if (u === 'trader_sg') {
          return [[{
            id: 2,
            username: 'trader_sg',
            email: 'trader@example.com',
            password_hash: knownCreds.hash,
            password_salt: knownCreds.salt,
            role: 'TRADER',
          }]];
        }
        return [[]];
      }
      if (sql.includes('SELECT password_hash, password_salt FROM users WHERE id = ?')) {
        return [[{
          password_hash: knownCreds.hash,
          password_salt: knownCreds.salt,
        }]];
      }
      if (sql.includes('FROM users WHERE id = ?')) {
        const uid = params && params[0];
        if (uid === 1) {
          return [[{ id: 1, username: 'leekwan', email: 'leekwan@example.com', role: 'ADMIN', created_at: '2026-11-20 10:00:00' }]];
        }
        if (uid === 2) {
          return [[{ id: 2, username: 'trader_sg', email: 'trader@example.com', role: 'TRADER', created_at: '2026-11-20 10:00:00' }]];
        }
        return [[]];
      }
      if (sql.includes('INSERT INTO users')) {
        return [{ insertId: 55 }];
      }
      if (sql.includes('UPDATE users SET')) {
        return [{ affectedRows: 1 }];
      }
      if (sql.includes('SELECT id, username, email FROM users')) {
        return [[
          { id: 1, username: 'leekwan', email: 'leekwan@example.com' },
          { id: 2, username: 'trader_sg', email: 'trader@example.com' },
        ]];
      }

      // Assets & Watchlist queries
      if (sql.includes("WHERE symbol IN ('BTC/USDT', 'ETH/USDT', 'SOL/USDT')")) {
        return [[{ id: 1 }, { id: 2 }, { id: 3 }]];
      }
      if (sql.includes('FROM user_watchlist uw') && sql.includes('JOIN assets a')) {
        return [[
          {
            id: 1,
            symbol: 'BTC/USDT',
            name: 'Bitcoin',
            last_d1_close: 95000,
            prev_d1_close: 90000,
            change_24h_pct: 5.56,
            last_updated: '2026-11-28 12:00:00',
            sort_order: 1,
            is_pinned: 1,
            holding_qty: 2.0,
            avg_cost: 75000,
            alert_count: 1,
          },
          {
            id: 2,
            symbol: 'ETH/USDT',
            name: 'Ethereum',
            last_d1_close: 3400,
            prev_d1_close: 3300,
            change_24h_pct: 3.03,
            last_updated: '2026-11-28 12:00:00',
            sort_order: 2,
            is_pinned: 0,
            holding_qty: null,
            avg_cost: null,
            alert_count: 0,
          },
        ]];
      }
      if (sql.includes('FROM user_watchlist WHERE user_id = ? AND asset_id = ?')) {
        const [uid, aid] = params;
        if (userWatchlists.has(uid) && userWatchlists.get(uid).has(aid)) {
          return [[{ id: 1 }]];
        }
        return [[]];
      }
      if (sql.includes('INSERT INTO user_watchlist') || sql.includes('INSERT IGNORE INTO user_watchlist')) {
        const [uid, aid] = params;
        if (!userWatchlists.has(uid)) userWatchlists.set(uid, new Set());
        userWatchlists.get(uid).add(aid);
        return [{ insertId: 20 }];
      }
      if (sql.includes('DELETE FROM user_watchlist WHERE user_id = ? AND asset_id = ?')) {
        const [uid, aid] = params;
        if (userWatchlists.has(uid)) userWatchlists.get(uid).delete(aid);
        return [{ affectedRows: 1 }];
      }
      if (sql.includes('FROM assets WHERE symbol = ?')) {
        const [sym] = params;
        if (sym === 'BTC/USDT') return [[{ id: 1, symbol: 'BTC/USDT', last_d1_close: 95000 }]];
        if (sym === 'SOL/USDT') return [[{ id: 3, symbol: 'SOL/USDT', last_d1_close: 195 }]];
        return [[]];
      }
      if (sql.includes('FROM assets WHERE id = ?')) {
        const [aid] = params;
        if (aid === 1) return [[{ id: 1, symbol: 'BTC/USDT', name: 'Bitcoin', last_d1_close: 95000, last_updated: '2026-11-28 12:00:00' }]];
        if (aid === 2) return [[{ id: 2, symbol: 'ETH/USDT', name: 'Ethereum', last_d1_close: 3400, last_updated: '2026-11-28 12:00:00' }]];
        return [[]];
      }

      // Exchanges
      if (sql.includes('FROM exchanges')) {
        return [[
          { id: 1, ccxt_id: 'okx', display_name: 'OKX Singapore' },
          { id: 2, ccxt_id: 'binance', display_name: 'Binance Global' },
        ]];
      }

      // OHLCV Candles with volume
      if (sql.includes('FROM asset_ohlcv')) {
        return [[
          { candle_time: '2026-11-27', open_price: 92000, high_price: 95500, low_price: 91000, close_price: 95000, volume: 18420.5 },
          { candle_time: '2026-11-26', open_price: 90000, high_price: 92500, low_price: 89500, close_price: 92000, volume: 15300.2 },
        ]];
      }

      // Alerts
      if (sql.includes('FROM price_alerts pa') && sql.includes('JOIN users u')) {
        return [[
          {
            id: 1,
            user_id: 1,
            username: 'leekwan',
            asset_id: 1,
            asset_symbol: 'BTC/USDT',
            asset_name: 'Bitcoin',
            last_d1_close: 95000,
            change_24h_pct: 5.56,
            exchange_id: 1,
            exchange_name: 'OKX Singapore',
            target_price: 100000,
            condition_type: 'ABOVE',
            condition_metric: 'PRICE',
            is_triggered: alertTriggeredState ? 1 : 0,
            notification_channel: 'IN_APP',
            recipient_target: null,
            created_at: '2026-11-28 10:00:00',
          },
        ]];
      }
      if (sql.includes('INSERT INTO price_alerts')) {
        return [{ insertId: 77 }];
      }
      if (sql.includes('UPDATE price_alerts SET is_triggered = ?')) {
        alertTriggeredState = Boolean(params[0]);
        return [{ affectedRows: 1 }];
      }
      if (sql.includes('UPDATE price_alerts')) {
        const alertId = params[params.length - 2];
        const userId = params[params.length - 1];
        if (alertId === 1 && userId === 1) {
          return [{ affectedRows: 1 }];
        }
        return [{ affectedRows: 0 }];
      }
      if (sql.includes('DELETE FROM price_alerts WHERE id = ? AND user_id = ?')) {
        const [aid, uid] = params;
        if (aid === 1 && uid === 1) {
          return [{ affectedRows: 1 }];
        }
        return [{ affectedRows: 0 }];
      }
      if (sql.includes('DELETE FROM price_alerts WHERE user_id = ? AND asset_id = ?')) {
        return [{ affectedRows: 1 }];
      }
      if (sql.includes('FROM price_alerts WHERE id = ? AND user_id = ?')) {
        const [aid, uid] = params;
        if (aid === 1 && uid === 1) {
          return [[{
            id: 1,
            user_id: 1,
            asset_id: 1,
            target_price: 100000,
            condition_type: 'ABOVE',
            is_triggered: alertTriggeredState,
          }]];
        }
        return [[]];
      }

      return [[]];
    },
  };

  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });

  t.beforeEach(() => {
    queryLog = [];
    alertTriggeredState = false;
    pool.query = mockDb.query.bind(mockDb);
    pool.getConnection = mockDb.getConnection.bind(mockDb);
  });

  t.after(async () => {
    pool.query = originalPoolQuery;
    pool.getConnection = originalGetConnection;
    priceService.refreshAllPrices = originalRefresh;
    tokenService.verifyToken = originalVerifyPat;
    seedModule.seedDatabase = originalSeed;
    await new Promise((resolve) => server.close(resolve));
  });

  // =========================================================================
  // 1. CORS & Error Handling Middleware
  // =========================================================================
  await t.test('CORS preflight OPTIONS returns 204 with credentials headers for Vite SPA', async () => {
    const res = await fetch(`${baseUrl}/api/dashboard`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'http://localhost:5173',
        'Access-Control-Request-Method': 'GET',
      },
    });
    assert.equal(res.status, 204);
    assert.equal(res.headers.get('access-control-allow-origin'), 'http://localhost:5173');
    assert.equal(res.headers.get('access-control-allow-credentials'), 'true');
  });

  await t.test('Unmapped /api/* routes return structured 404 JSON instead of HTML', async () => {
    const res = await fetch(`${baseUrl}/api/unknown-spa-route`, {
      headers: adminHeaders,
    });
    assert.equal(res.status, 404);
    const data = await res.json();
    assert.equal(data.success, false);
    assert.equal(data.error, 'API endpoint not found');
  });

  // =========================================================================
  // 2. Authentication Endpoints (/api/auth/*)
  // =========================================================================
  await t.test('POST /api/auth/login validates inputs, rejects bad passwords, and issues JWT on valid credentials', async () => {
    // Missing fields -> 400
    const missingRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'leekwan' }),
    });
    assert.equal(missingRes.status, 400);
    const missingJson = await missingRes.json();
    assert.equal(missingJson.success, false);

    // Invalid password -> 401
    const wrongRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'leekwan', password: 'wrong_password' }),
    });
    assert.equal(wrongRes.status, 401);
    const wrongJson = await wrongRes.json();
    assert.equal(wrongJson.success, false);

    // Valid credentials -> 200 + Set-Cookie + JSON user & token
    const okRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'leekwan', password: 'password123' }),
    });
    assert.equal(okRes.status, 200);
    assert.ok(okRes.headers.get('set-cookie')?.includes('jwt_token='));
    const okJson = await okRes.json();
    assert.equal(okJson.success, true);
    assert.equal(okJson.user.username, 'leekwan');
    assert.equal(okJson.user.role, 'ADMIN');
    assert.ok(okJson.token);
  });

  await t.test('POST /api/auth/register enforces 6+ char password, blocks duplicates, and seeds default watchlist', async () => {
    // Short password -> 400
    const shortRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'alice', email: 'alice@example.com', password: '123' }),
    });
    assert.equal(shortRes.status, 400);

    // Duplicate username -> 409
    const dupRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'leekwan', email: 'new@example.com', password: 'password123' }),
    });
    assert.equal(dupRes.status, 409);

    // Valid new registration -> 201 + seeds default watchlist
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'alice_trader', email: 'alice@example.com', password: 'password123' }),
    });
    assert.equal(regRes.status, 201);
    assert.ok(regRes.headers.get('set-cookie')?.includes('jwt_token='));
    const regJson = await regRes.json();
    assert.equal(regJson.success, true);
    assert.equal(regJson.user.id, 55);
    assert.equal(regJson.user.role, 'TRADER');

    const seededWatchlist = queryLog.filter((q) => q.sql.includes('INSERT IGNORE INTO user_watchlist'));
    assert.equal(seededWatchlist.length, 3, 'Should seed BTC, ETH, SOL into new trader watchlist');
  });

  await t.test('GET /api/auth/me and POST /api/auth/logout manage session lifecycle', async () => {
    // Unauthenticated GET /api/auth/me -> 401
    const unauthRes = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(unauthRes.status, 401);

    // Authenticated GET /api/auth/me -> 200
    const meRes = await fetch(`${baseUrl}/api/auth/me`, { headers: traderHeaders });
    assert.equal(meRes.status, 200);
    const meJson = await meRes.json();
    assert.equal(meJson.success, true);
    assert.equal(meJson.user.username, 'trader_sg');
    assert.equal(meJson.user.role, 'TRADER');

    // POST /api/auth/logout -> 200 & expires cookie
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, { method: 'POST' });
    assert.equal(logoutRes.status, 200);
    assert.ok(logoutRes.headers.get('set-cookie')?.includes('Max-Age=0'));
  });

  // =========================================================================
  // 3. Dashboard & Portfolio Enrichment (/api/dashboard)
  // =========================================================================
  await t.test('GET /api/dashboard computes unrealised P/L portfolio summary and returns workspace state', async () => {
    const res = await fetch(`${baseUrl}/api/dashboard?status=active`, {
      headers: adminHeaders,
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.currentUser.username, 'leekwan');

    // Check Portfolio P/L computation: 2.0 BTC @ $95,000 = $190,000 value vs $75,000 avg_cost ($150,000 cost) -> +$40,000 (+26.67%)
    assert.equal(data.portfolioSummary.hasHoldings, true);
    assert.equal(data.portfolioSummary.totalValue, 190000);
    assert.equal(data.portfolioSummary.totalCost, 150000);
    assert.equal(data.portfolioSummary.totalPl, 40000);
    assert.ok(Math.abs(data.portfolioSummary.totalPlPct - 26.6666) < 0.01);

    const btcAsset = data.assets.find((a) => a.symbol === 'BTC/USDT');
    assert.ok(btcAsset);
    assert.equal(btcAsset.position_value, 190000);
    assert.equal(btcAsset.unrealised_pl, 40000);
  });

  // =========================================================================
  // 4. Alerts JSON CRUD, SMA_CROSS Default Target, Toggle & IDOR Protection
  // =========================================================================
  await t.test('POST /api/alerts auto-defaults target_price for SMA_CROSS and validates bounds for PRICE', async () => {
    // Invalid target price on PRICE alert -> 400 JSON
    const badRes = await fetch(`${baseUrl}/api/alerts`, {
      method: 'POST',
      headers: { ...adminHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        asset_id: 1,
        exchange_id: 1,
        condition_type: 'ABOVE',
        target_price: -10,
      }),
    });
    assert.equal(badRes.status, 400);
    const badJson = await badRes.json();
    assert.equal(badJson.success, false);

    // SMA_GOLDEN_CROSS with target_price: 0 should auto-default to 1 and succeed (201)
    const smaRes = await fetch(`${baseUrl}/api/alerts`, {
      method: 'POST',
      headers: { ...adminHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        asset_id: 1,
        exchange_id: 1,
        condition_type: 'SMA_GOLDEN_CROSS',
        target_price: 0,
        notification_channel: 'IN_APP',
      }),
    });
    assert.equal(smaRes.status, 201);
    const smaJson = await smaRes.json();
    assert.equal(smaJson.success, true);
    assert.equal(smaJson.alert.condition_metric, 'SMA_CROSS');
    assert.equal(smaJson.alert.target_price, 1);
  });

  await t.test('PUT /api/alerts/:id, POST /api/alerts/:id/toggle, and DELETE /api/alerts/:id enforce IDOR ownership', async () => {
    // Trader 2 attempts to update Admin's alert #1 -> 404
    const idorPut = await fetch(`${baseUrl}/api/alerts/1`, {
      method: 'PUT',
      headers: { ...traderHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        asset_id: 1,
        exchange_id: 1,
        condition_type: 'BELOW',
        target_price: 50000,
      }),
    });
    assert.equal(idorPut.status, 404);

    // Trader 2 attempts to toggle Admin's alert #1 -> 404
    const idorToggle = await fetch(`${baseUrl}/api/alerts/1/toggle`, {
      method: 'POST',
      headers: { ...traderHeaders, 'Content-Type': 'application/json' },
    });
    assert.equal(idorToggle.status, 404);

    // Trader 2 attempts to delete Admin's alert #1 -> 404
    const idorDel = await fetch(`${baseUrl}/api/alerts/1`, {
      method: 'DELETE',
      headers: traderHeaders,
    });
    assert.equal(idorDel.status, 404);

    // Owner (Admin) toggles alert #1 to triggered (true) and then re-arms to active (false)
    const toggleOn = await fetch(`${baseUrl}/api/alerts/1/toggle`, {
      method: 'POST',
      headers: { ...adminHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_triggered: true }),
    });
    assert.equal(toggleOn.status, 200);
    const toggleOnJson = await toggleOn.json();
    assert.equal(toggleOnJson.is_triggered, true);

    const toggleOff = await fetch(`${baseUrl}/api/alerts/1/toggle`, {
      method: 'POST',
      headers: { ...adminHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_triggered: false }),
    });
    assert.equal(toggleOff.status, 200);
    const toggleOffJson = await toggleOff.json();
    assert.equal(toggleOffJson.is_triggered, false);
  });

  await t.test('Personal Access Token (PAT) scope enforcement blocks write operations for read-only tokens', async () => {
    tokenService.verifyToken = async (rawToken) => {
      if (rawToken === 'cpat_readonly_token') {
        return {
          id: 2,
          username: 'trader_sg',
          role: 'TRADER',
          isApiToken: true,
          tokenScopes: ['read:alerts'],
        };
      }
      return null;
    };

    const patHeaders = {
      Authorization: 'Bearer cpat_readonly_token',
      'Content-Type': 'application/json',
    };

    // GET /api/alerts allowed with read:alerts
    const getRes = await fetch(`${baseUrl}/api/alerts`, { headers: patHeaders });
    assert.equal(getRes.status, 200);

    // POST /api/alerts blocked without write:alerts -> 403
    const postRes = await fetch(`${baseUrl}/api/alerts`, {
      method: 'POST',
      headers: patHeaders,
      body: JSON.stringify({
        asset_id: 1,
        exchange_id: 1,
        condition_type: 'ABOVE',
        target_price: 99000,
      }),
    });
    assert.equal(postRes.status, 403);
  });

  // =========================================================================
  // 5. Watchlist Assets & Chart Volume Series (/api/assets/*)
  // =========================================================================
  await t.test('GET /api/assets, POST /api/assets, DELETE /api/assets/:id and chart volumeSeries work as JSON endpoints', async () => {
    // 1. GET /api/assets
    const getRes = await fetch(`${baseUrl}/api/assets`, { headers: adminHeaders });
    assert.equal(getRes.status, 200);
    const getJson = await getRes.json();
    assert.equal(getJson.success, true);
    assert.equal(getJson.assets.length, 2);

    // 2. POST /api/assets adds SOL/USDT to user 1 watchlist
    const addRes = await fetch(`${baseUrl}/api/assets`, {
      method: 'POST',
      headers: { ...adminHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbol: 'SOL/USDT', name: 'Solana' }),
    });
    assert.equal(addRes.status, 201);
    const addJson = await addRes.json();
    assert.equal(addJson.success, true);
    assert.equal(addJson.asset.symbol, 'SOL/USDT');

    // 3. DELETE /api/assets/2 removes ETH/USDT from user 1 watchlist
    const delRes = await fetch(`${baseUrl}/api/assets/2`, {
      method: 'DELETE',
      headers: adminHeaders,
    });
    assert.equal(delRes.status, 200);
    const delJson = await delRes.json();
    assert.equal(delJson.success, true);

    const watchlistDelQuery = queryLog.find((q) => q.sql.includes('DELETE FROM user_watchlist WHERE user_id = ? AND asset_id = ?'));
    assert.ok(watchlistDelQuery);
    assert.deepEqual(watchlistDelQuery.params, [1, 2]);

    // 4. GET /api/assets/1/chart-data returns both candlestick series and volumeSeries
    const chartRes = await fetch(`${baseUrl}/api/assets/1/chart-data?timeframe=1d&days=30`, {
      headers: adminHeaders,
    });
    assert.equal(chartRes.status, 200);
    const chartJson = await chartRes.json();
    assert.ok(Array.isArray(chartJson.series));
    assert.ok(Array.isArray(chartJson.volumeSeries));
    assert.equal(chartJson.volumeSeries.length, chartJson.series.length);
    assert.equal(typeof chartJson.volumeSeries[0].y, 'number');
  });

  // =========================================================================
  // 6. Profile, Refresh & Admin Reset Endpoints
  // =========================================================================
  await t.test('GET & PUT /api/profile verifies current_password when changing password and blocks duplicates', async () => {
    // GET /api/profile
    const getRes = await fetch(`${baseUrl}/api/profile`, { headers: adminHeaders });
    assert.equal(getRes.status, 200);
    const getJson = await getRes.json();
    assert.equal(getJson.user.username, 'leekwan');

    // Duplicate username -> 409
    const dupRes = await fetch(`${baseUrl}/api/profile`, {
      method: 'PUT',
      headers: { ...adminHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'taken_user', email: 'leekwan@example.com' }),
    });
    assert.equal(dupRes.status, 409);

    // Password change with wrong current_password -> 401
    const badPwRes = await fetch(`${baseUrl}/api/profile`, {
      method: 'PUT',
      headers: { ...adminHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'leekwan',
        email: 'leekwan@example.com',
        current_password: 'wrong_current_password',
        new_password: 'newpassword123',
      }),
    });
    assert.equal(badPwRes.status, 401);

    // Password change with valid current_password -> 200
    const okPwRes = await fetch(`${baseUrl}/api/profile`, {
      method: 'PUT',
      headers: { ...adminHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'leekwan',
        email: 'leekwan@example.com',
        current_password: 'password123',
        new_password: 'newpassword123',
      }),
    });
    assert.equal(okPwRes.status, 200);
    const okPwJson = await okPwRes.json();
    assert.equal(okPwJson.success, true);
  });

  await t.test('POST /api/refresh and POST /api/admin/reset return JSON and enforce RBAC/production safety', async () => {
    priceService.refreshAllPrices = async () => ({
      sourceUsed: 'OKX Singapore',
      updatedAssets: [{ symbol: 'BTC/USDT', close: 95200 }],
      triggeredCount: 1,
    });

    // Authenticated trader can call POST /api/refresh
    const refRes = await fetch(`${baseUrl}/api/refresh`, {
      method: 'POST',
      headers: traderHeaders,
    });
    assert.equal(refRes.status, 200);
    const refJson = await refRes.json();
    assert.equal(refJson.success, true);
    assert.equal(refJson.result.sourceUsed, 'OKX Singapore');

    // Trader forbidden from POST /api/admin/reset -> 403
    const traderReset = await fetch(`${baseUrl}/api/admin/reset`, {
      method: 'POST',
      headers: traderHeaders,
    });
    assert.equal(traderReset.status, 403);

    // Admin allowed to call POST /api/admin/reset -> 200 JSON
    let seedInvoked = false;
    seedModule.seedDatabase = async () => {
      seedInvoked = true;
    };
    const adminReset = await fetch(`${baseUrl}/api/admin/reset`, {
      method: 'POST',
      headers: adminHeaders,
    });
    assert.equal(adminReset.status, 200);
    const resetJson = await adminReset.json();
    assert.equal(resetJson.success, true);
    assert.equal(seedInvoked, true);
  });
});
