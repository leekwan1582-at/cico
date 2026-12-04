/**
 * @file Single-Resource Trading Strategy CRUD & Validation Service (`/api/strategy`)
 * @description Provides strict server-side validation, IDOR-safe persistence,
 * `CUSTOM_RULE_DSL` expression sanitization, and atomic `is_default` management
 * for user-saved Gunbot Quant strategy presets.
 * @module services/strategyService
 */

const pool = require("../config/db");
const backtestService = require("./backtestService");

const VALID_TIMEFRAMES = ["15m", "1h", "4h", "1d", "1w"];
const VALID_STRATEGY_CODES = new Set(
  backtestService.STRATEGIES_CATALOG.map((s) => s.code)
);
const DSL_TOKEN_REGEX = /^[a-zA-Z0-9_.\s<>=&|!-]+$/;

/**
 * Strips HTML tags and trims a strategy name.
 *
 * @param {string} rawName
 * @returns {string}
 */
function sanitizeStrategyName(rawName) {
  return String(rawName ?? "")
    .replace(/<[^>]*>/g, "")
    .trim();
}

/**
 * Validates `CUSTOM_RULE_DSL` rule expressions against whitelisted tokens.
 *
 * @param {string} ruleText
 * @param {string} fieldName
 * @returns {string|null} Error message or null if valid.
 */
function validateDslRule(ruleText, fieldName) {
  if (typeof ruleText !== "string" || ruleText.trim().length === 0) {
    return `${fieldName} must be a non-empty rule expression for CUSTOM_RULE_DSL.`;
  }
  const trimmed = ruleText.trim();
  if (trimmed.length > 255) {
    return `${fieldName} must be 255 characters or less.`;
  }
  if (!DSL_TOKEN_REGEX.test(trimmed)) {
    return `${fieldName} contains disallowed characters.`;
  }
  return null;
}

/**
 * Validates incoming strategy payload for `POST`, `PUT`, or `PATCH`.
 *
 * @param {object} payload
 * @param {{ partial?: boolean }} [options]
 * @returns {{ valid: boolean, errors: string[], cleaned: object }}
 */
function validateStrategyPayload(payload = {}, { partial = false } = {}) {
  const errors = [];
  const cleaned = {};

  if (!partial || payload.name !== undefined) {
    const cleanName = sanitizeStrategyName(payload.name);
    if (cleanName.length < 3 || cleanName.length > 100) {
      errors.push("Strategy name must be between 3 and 100 characters.");
    } else {
      cleaned.name = cleanName;
    }
  }

  if (!partial || payload.strategy_code !== undefined) {
    const code = String(payload.strategy_code || "").trim().toUpperCase();
    if (!VALID_STRATEGY_CODES.has(code)) {
      errors.push(`Unsupported strategy_code: '${code || ""}'.`);
    } else {
      cleaned.strategy_code = code;
    }
  }

  if (!partial || payload.timeframe !== undefined) {
    const tf = payload.timeframe === undefined ? "1d" : String(payload.timeframe).trim();
    if (!VALID_TIMEFRAMES.includes(tf)) {
      errors.push(`Invalid timeframe '${tf}'. Allowed: ${VALID_TIMEFRAMES.join(", ")}.`);
    } else {
      cleaned.timeframe = tf;
    }
  }

  if (payload.params !== undefined) {
    if (payload.params === null || typeof payload.params !== "object" || Array.isArray(payload.params)) {
      errors.push("params must be a JSON object.");
    } else {
      cleaned.params = { ...payload.params };
    }
  } else if (!partial) {
    cleaned.params = {};
  }

  if (payload.is_default !== undefined) {
    cleaned.is_default = Boolean(payload.is_default);
  } else if (!partial) {
    cleaned.is_default = false;
  }

  const effectiveCode = cleaned.strategy_code;
  if (effectiveCode === "CUSTOM_RULE_DSL" && cleaned.params) {
    if (cleaned.params.entry_rule !== undefined) {
      const errEntry = validateDslRule(cleaned.params.entry_rule, "params.entry_rule");
      if (errEntry) errors.push(errEntry);
    } else if (!partial) {
      errors.push("params.entry_rule is required for CUSTOM_RULE_DSL.");
    }
    if (cleaned.params.exit_rule !== undefined) {
      const errExit = validateDslRule(cleaned.params.exit_rule, "params.exit_rule");
      if (errExit) errors.push(errExit);
    } else if (!partial) {
      errors.push("params.exit_rule is required for CUSTOM_RULE_DSL.");
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    cleaned,
  };
}

/**
 * Formats a `trading_strategies` DB row into the normalized API response object.
 *
 * @param {object} row
 * @returns {object}
 */
function formatStrategyRow(row) {
  let params = {};
  try {
    params = typeof row.params_json === "string"
      ? JSON.parse(row.params_json || "{}")
      : row.params_json || {};
  } catch {
    params = {};
  }

  return {
    id: row.id,
    user_id: row.user_id,
    name: row.name,
    strategy_code: row.strategy_code,
    timeframe: row.timeframe,
    params,
    is_default: Boolean(row.is_default),
    created_at: row.created_at,
    updated_at: row.updated_at || row.created_at,
  };
}

/**
 * Lists strategies for a user with optional `strategy_code`, `timeframe`, and `search` filters.
 */
async function listStrategies(userId, filters = {}) {
  let sql = `
    SELECT id, user_id, name, strategy_code, timeframe, params_json, is_default, created_at, updated_at
    FROM trading_strategies
    WHERE user_id = ?
  `;
  const params = [userId];

  if (filters.strategy_code) {
    sql += " AND strategy_code = ?";
    params.push(String(filters.strategy_code).trim().toUpperCase());
  }
  if (filters.timeframe && VALID_TIMEFRAMES.includes(filters.timeframe)) {
    sql += " AND timeframe = ?";
    params.push(filters.timeframe);
  }
  if (filters.search) {
    sql += " AND (name LIKE ? OR strategy_code LIKE ?)";
    const term = `%${String(filters.search).trim()}%`;
    params.push(term, term);
  }

  sql += " ORDER BY is_default DESC, created_at DESC";

  const [rows] = await pool.query(sql, params);
  return (rows || []).map(formatStrategyRow);
}

/**
 * Fetches a single strategy owned by `userId`.
 */
async function getStrategyById(userId, strategyId) {
  const [rows] = await pool.query(
    `SELECT id, user_id, name, strategy_code, timeframe, params_json, is_default, created_at, updated_at
     FROM trading_strategies
     WHERE id = ? AND user_id = ?`,
    [strategyId, userId]
  );
  if (!rows || rows.length === 0) return null;
  return formatStrategyRow(rows[0]);
}

/**
 * Creates a new strategy for `userId`.
 */
async function createStrategy(userId, cleaned) {
  if (cleaned.is_default) {
    await pool.query("UPDATE trading_strategies SET is_default = FALSE WHERE user_id = ?", [userId]);
  }

  const [result] = await pool.query(
    `INSERT INTO trading_strategies (user_id, name, strategy_code, timeframe, params_json, is_default)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      userId,
      cleaned.name,
      cleaned.strategy_code,
      cleaned.timeframe,
      JSON.stringify(cleaned.params || {}),
      Boolean(cleaned.is_default),
    ]
  );

  const now = new Date().toISOString();
  return {
    id: result.insertId,
    user_id: userId,
    name: cleaned.name,
    strategy_code: cleaned.strategy_code,
    timeframe: cleaned.timeframe,
    params: cleaned.params || {},
    is_default: Boolean(cleaned.is_default),
    created_at: now,
    updated_at: now,
  };
}

/**
 * Full `PUT` update of an existing strategy owned by `userId`.
 */
async function updateStrategy(userId, strategyId, cleaned) {
  const existing = await getStrategyById(userId, strategyId);
  if (!existing) return null;

  if (cleaned.is_default) {
    await pool.query(
      "UPDATE trading_strategies SET is_default = FALSE WHERE user_id = ? AND id <> ?",
      [userId, strategyId]
    );
  }

  await pool.query(
    `UPDATE trading_strategies
     SET name = ?, strategy_code = ?, timeframe = ?, params_json = ?, is_default = ?
     WHERE id = ? AND user_id = ?`,
    [
      cleaned.name,
      cleaned.strategy_code,
      cleaned.timeframe,
      JSON.stringify(cleaned.params || {}),
      Boolean(cleaned.is_default),
      strategyId,
      userId,
    ]
  );

  return {
    ...existing,
    name: cleaned.name,
    strategy_code: cleaned.strategy_code,
    timeframe: cleaned.timeframe,
    params: cleaned.params || {},
    is_default: Boolean(cleaned.is_default),
    updated_at: new Date().toISOString(),
  };
}

/**
 * Partial `PATCH` update of an existing strategy owned by `userId`, merging `params`.
 */
async function patchStrategy(userId, strategyId, cleaned) {
  const existing = await getStrategyById(userId, strategyId);
  if (!existing) return null;

  const nextName = cleaned.name !== undefined ? cleaned.name : existing.name;
  const nextCode = cleaned.strategy_code !== undefined ? cleaned.strategy_code : existing.strategy_code;
  const nextTf = cleaned.timeframe !== undefined ? cleaned.timeframe : existing.timeframe;
  const nextDefault = cleaned.is_default !== undefined ? cleaned.is_default : existing.is_default;
  const mergedParams = cleaned.params !== undefined
    ? { ...existing.params, ...cleaned.params }
    : existing.params;

  if (nextCode === "CUSTOM_RULE_DSL") {
    const errEntry = validateDslRule(mergedParams.entry_rule, "params.entry_rule");
    if (errEntry) {
      const err = new Error(errEntry);
      err.status = 400;
      throw err;
    }
    const errExit = validateDslRule(mergedParams.exit_rule, "params.exit_rule");
    if (errExit) {
      const err = new Error(errExit);
      err.status = 400;
      throw err;
    }
  }

  if (nextDefault) {
    await pool.query(
      "UPDATE trading_strategies SET is_default = FALSE WHERE user_id = ? AND id <> ?",
      [userId, strategyId]
    );
  }

  await pool.query(
    `UPDATE trading_strategies
     SET name = ?, strategy_code = ?, timeframe = ?, params_json = ?, is_default = ?
     WHERE id = ? AND user_id = ?`,
    [
      nextName,
      nextCode,
      nextTf,
      JSON.stringify(mergedParams),
      Boolean(nextDefault),
      strategyId,
      userId,
    ]
  );

  return {
    ...existing,
    name: nextName,
    strategy_code: nextCode,
    timeframe: nextTf,
    params: mergedParams,
    is_default: Boolean(nextDefault),
    updated_at: new Date().toISOString(),
  };
}

/**
 * Deletes a single strategy owned by `userId`.
 */
async function deleteStrategy(userId, strategyId) {
  const [result] = await pool.query(
    "DELETE FROM trading_strategies WHERE id = ? AND user_id = ?",
    [strategyId, userId]
  );
  return Boolean(result && result.affectedRows > 0);
}

module.exports = {
  VALID_TIMEFRAMES,
  VALID_STRATEGY_CODES,
  validateStrategyPayload,
  formatStrategyRow,
  listStrategies,
  getStrategyById,
  createStrategy,
  updateStrategy,
  patchStrategy,
  deleteStrategy,
};
