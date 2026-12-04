-- Migration 017: Extend trading_strategies for full single-resource CRUD (/api/strategy)
-- Adds 15m timeframe support and updated_at audit timestamp.

ALTER TABLE trading_strategies
  MODIFY COLUMN timeframe ENUM('15m', '1h', '4h', '1d', '1w') NOT NULL DEFAULT '1d',
  ADD COLUMN updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at;
