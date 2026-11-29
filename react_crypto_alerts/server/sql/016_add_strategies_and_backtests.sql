-- Migration 016: Add trading_strategies and backtest_runs tables for Gunbot Quant (GQ) Integration
-- Stores user-saved strategy presets and historical backtest execution metrics & equity summaries.

CREATE TABLE IF NOT EXISTS trading_strategies (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    name VARCHAR(100) NOT NULL,
    strategy_code VARCHAR(50) NOT NULL,
    timeframe ENUM('1h', '4h', '1d', '1w') NOT NULL DEFAULT '1d',
    params_json LONGTEXT NOT NULL,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_strategies_user (user_id, created_at DESC),
    CONSTRAINT fk_strategies_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS backtest_runs (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    asset_id INT UNSIGNED NULL,
    exchange_id INT UNSIGNED NOT NULL DEFAULT 1,
    scope ENUM('SINGLE_PAIR', 'WATCHLIST_BATCH') NOT NULL DEFAULT 'SINGLE_PAIR',
    strategy_code VARCHAR(50) NOT NULL,
    timeframe ENUM('1h', '4h', '1d', '1w') NOT NULL DEFAULT '1d',
    initial_capital DECIMAL(18, 2) NOT NULL DEFAULT 10000.00,
    net_roi_pct DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    max_drawdown_pct DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    win_rate_pct DECIMAL(6, 2) NOT NULL DEFAULT 0.00,
    profit_factor DECIMAL(8, 2) NOT NULL DEFAULT 0.00,
    sharpe_ratio DECIMAL(8, 2) NOT NULL DEFAULT 0.00,
    total_trades INT UNSIGNED NOT NULL DEFAULT 0,
    summary_json LONGTEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_backtest_runs_user (user_id, created_at DESC),
    CONSTRAINT fk_backtest_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_backtest_asset FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE SET NULL,
    CONSTRAINT fk_backtest_exchange FOREIGN KEY (exchange_id) REFERENCES exchanges(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
