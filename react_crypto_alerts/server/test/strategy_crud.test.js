/**
 * @file Single-Resource `/api/strategy` CRUD & Validation Unit/Integration Tests
 * @description Verifies `strategyService` validation (40 Gunbot Quant codes, 15m-1w timeframes,
 * CUSTOM_RULE_DSL sanitization), IDOR ownership enforcement, `PATCH` parameter merging,
 * and `GET`, `POST`, `PUT`, `PATCH`, `DELETE` endpoints on `/api/strategy`.
 */

const { describe, it, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const http = require("http");

const strategyService = require("../services/strategyService");
const authService = require("../services/authService");
const pool = require("../config/db");
const app = require("../index");

describe("Phase 1 – /api/strategy Single-Resource CRUD & Validation", () => {
  it("validates strategy names, 40 Gunbot Quant codes, 15m-1w timeframes, and CUSTOM_RULE_DSL tokens", () => {
    const invalidCode = strategyService.validateStrategyPayload({
      name: "Test Strategy",
      strategy_code: "NON_EXISTENT_CODE",
      timeframe: "1d",
    });
    assert.equal(invalidCode.valid, false);
    assert.ok(invalidCode.errors.some((e) => e.includes("Unsupported strategy_code")));

    const unsafeDsl = strategyService.validateStrategyPayload({
      name: "Unsafe DSL",
      strategy_code: "CUSTOM_RULE_DSL",
      timeframe: "15m",
      params: {
        entry_rule: "process.exit(1); rsi < 30",
        exit_rule: "rsi > 70",
      },
    });
    assert.equal(unsafeDsl.valid, false);
    assert.ok(unsafeDsl.errors.some((e) => e.includes("disallowed characters")));

    const validDsl = strategyService.validateStrategyPayload({
      name: "<b>Safe</b> DSL 15m",
      strategy_code: "CUSTOM_RULE_DSL",
      timeframe: "15m",
      params: {
        entry_rule: "rsi < 38 && close > bb_lower",
        exit_rule: "rsi > 68 || close > bb_upper",
      },
      is_default: true,
    });
    assert.equal(validDsl.valid, true);
    assert.equal(validDsl.cleaned.name, "Safe DSL 15m");
    assert.equal(validDsl.cleaned.timeframe, "15m");
    assert.equal(validDsl.cleaned.is_default, true);
  });

  describe("HTTP CRUD Routes (/api/strategy & /api/strategy/:id)", () => {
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
      pool.query = async (sql, params) => {
        if (sql.includes("DELETE FROM trading_strategies WHERE id = ? AND user_id = ?")) {
          const [id, userId] = params;
          return [{ affectedRows: id === 12 && userId === 1 ? 1 : 0 }];
        }
        if (sql.includes("WHERE id = ? AND user_id = ?")) {
          const [id, userId] = params;
          if (Number(id) === 12 && Number(userId) === 1) {
            return [[{
              id: 12,
              user_id: 1,
              name: "ETH SpotGrid Range",
              strategy_code: "SPOT_GRID_ADVANCED",
              timeframe: "4h",
              params_json: JSON.stringify({ grid_step_pct: 1.8, max_buy_count: 5 }),
              is_default: 0,
              created_at: "2026-11-30T00:00:00Z",
              updated_at: "2026-11-30T00:00:00Z",
            }]];
          }
          return [[]];
        }
        if (sql.includes("FROM trading_strategies") && sql.includes("WHERE user_id = ?")) {
          return [[{
            id: 12,
            user_id: 1,
            name: "ETH SpotGrid Range",
            strategy_code: "SPOT_GRID_ADVANCED",
            timeframe: "4h",
            params_json: JSON.stringify({ grid_step_pct: 1.8, max_buy_count: 5 }),
            is_default: 1,
            created_at: "2026-11-30T00:00:00Z",
            updated_at: "2026-11-30T00:00:00Z",
          }]];
        }
        if (sql.includes("INSERT INTO trading_strategies")) {
          return [{ insertId: 12 }];
        }
        if (sql.includes("UPDATE trading_strategies")) {
          return [{ affectedRows: 1 }];
        }
        return [[]];
      };
    });

    it("supports POST, GET list, GET/:id, PUT/:id, PATCH/:id (param merge), and DELETE/:id", async () => {
      // 1. POST /api/strategy
      const createResp = await fetch(`${baseUrl}/api/strategy`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: authCookie },
        body: JSON.stringify({
          name: "ETH SpotGrid Range",
          strategy_code: "SPOT_GRID_ADVANCED",
          timeframe: "4h",
          params: { grid_step_pct: 1.8, max_buy_count: 5 },
          is_default: true,
        }),
      });
      assert.equal(createResp.status, 201);
      const created = await createResp.json();
      assert.equal(created.strategy.id, 12);
      assert.equal(created.strategy.is_default, true);

      // 2. GET /api/strategy
      const listResp = await fetch(`${baseUrl}/api/strategy?timeframe=4h`, {
        headers: { Cookie: authCookie },
      });
      assert.equal(listResp.status, 200);
      const listed = await listResp.json();
      assert.equal(listed.strategies.length, 1);

      // 3. GET /api/strategy/:id
      const getResp = await fetch(`${baseUrl}/api/strategy/12`, {
        headers: { Cookie: authCookie },
      });
      assert.equal(getResp.status, 200);
      const single = await getResp.json();
      assert.equal(single.strategy.name, "ETH SpotGrid Range");

      // 4. PUT /api/strategy/:id
      const putResp = await fetch(`${baseUrl}/api/strategy/12`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Cookie: authCookie },
        body: JSON.stringify({
          name: "ETH SpotGrid v2",
          strategy_code: "SPOT_GRID_ADVANCED",
          timeframe: "15m",
          params: { grid_step_pct: 1.2, max_buy_count: 6 },
          is_default: true,
        }),
      });
      assert.equal(putResp.status, 200);
      const updated = await putResp.json();
      assert.equal(updated.strategy.timeframe, "15m");
      assert.equal(updated.strategy.params.grid_step_pct, 1.2);

      // 5. PATCH /api/strategy/:id (merges params with existing max_buy_count: 5)
      const patchResp = await fetch(`${baseUrl}/api/strategy/12`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: authCookie },
        body: JSON.stringify({
          params: { grid_step_pct: 2.5 },
        }),
      });
      assert.equal(patchResp.status, 200);
      const patched = await patchResp.json();
      assert.equal(patched.strategy.params.grid_step_pct, 2.5);
      assert.equal(patched.strategy.params.max_buy_count, 5);

      // 6. IDOR check -> 404 on unknown/unowned ID
      const idorResp = await fetch(`${baseUrl}/api/strategy/999`, {
        headers: { Cookie: authCookie },
      });
      assert.equal(idorResp.status, 404);

      // 7. DELETE /api/strategy/:id
      const delResp = await fetch(`${baseUrl}/api/strategy/12`, {
        method: "DELETE",
        headers: { Cookie: authCookie },
      });
      assert.equal(delResp.status, 200);
    });
  });
});
