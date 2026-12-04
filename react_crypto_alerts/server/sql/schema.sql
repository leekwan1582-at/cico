CREATE DATABASE IF NOT EXISTS crypto_alerts_db;
USE crypto_alerts_db;

-- Table 1: Users
CREATE TABLE users (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    password_salt VARCHAR(64) NOT NULL,
    role ENUM('ADMIN', 'TRADER') NOT NULL DEFAULT 'TRADER',
    must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Table 2: Exchanges (e.g., OKX, Binance, Kraken)
CREATE TABLE exchanges (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ccxt_id VARCHAR(30) NOT NULL UNIQUE,      -- e.g., 'okx', 'binance'
    display_name VARCHAR(50) NOT NULL,        -- e.g., 'OKX Singapore', 'Binance'
    is_active BOOLEAN DEFAULT TRUE,
    priority_order INT UNSIGNED DEFAULT 1
);

-- Table 3: Crypto Assets
CREATE TABLE assets (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    symbol VARCHAR(20) NOT NULL UNIQUE,       -- e.g., 'BTC/USDT', 'ETH/USDT'
    name VARCHAR(50) NOT NULL,                -- e.g., 'Bitcoin', 'Ethereum'
    last_d1_close DECIMAL(18, 8) DEFAULT 0.0,
    prev_d1_close DECIMAL(18, 8) DEFAULT 0.0,
    change_24h_pct DECIMAL(8, 4) DEFAULT 0.0,
    last_updated DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Table 4: Price Alerts (Links Users, Assets, and Exchanges)
CREATE TABLE price_alerts (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    asset_id INT UNSIGNED NOT NULL,
    exchange_id INT UNSIGNED NOT NULL,
    target_price DECIMAL(18, 8) NOT NULL,
    reference_baseline DECIMAL(18, 8) NULL,   -- Initial entry price for relative metrics
    peak_price DECIMAL(18, 8) NULL,           -- High watermark for trailing stops
    condition_type VARCHAR(40) NOT NULL,      -- 'ABOVE', 'BELOW', 'PCT_CHANGE_24H_ABOVE', 'PCT_CHANGE_24H_BELOW', 'TRAILING_STOP', 'RSI_ABOVE', 'RSI_BELOW', 'SMA_GOLDEN_CROSS', 'SMA_DEATH_CROSS', 'VOLUME_SPIKE'
    condition_metric VARCHAR(30) NOT NULL DEFAULT 'PRICE', -- 'PRICE', 'PCT_CHANGE_24H', 'TRAILING_STOP', 'RSI_14', 'SMA_CROSS', 'VOLUME_SPIKE'
    is_triggered BOOLEAN DEFAULT FALSE,
    notification_channel VARCHAR(20) NOT NULL DEFAULT 'IN_APP', -- 'EMAIL', 'TELEGRAM', 'DISCORD', 'IN_APP'
    recipient_target VARCHAR(255) NULL,       -- Email address, Telegram chat ID, Discord webhook URL, or user handle
    triggered_at DATETIME NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE CASCADE,
    FOREIGN KEY (exchange_id) REFERENCES exchanges(id) ON DELETE RESTRICT
);

-- Table 5: Asset OHLCV Historical Candles (Partitioned by Asset & Exchange & Timeframe)
CREATE TABLE IF NOT EXISTS asset_ohlcv (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    asset_id INT UNSIGNED NOT NULL,
    exchange_id INT UNSIGNED NOT NULL,
    timeframe VARCHAR(10) NOT NULL DEFAULT '1d', -- '1h', '4h', '1d', '1w'
    candle_time DATETIME NOT NULL,
    open_price DECIMAL(18, 8) NOT NULL,
    high_price DECIMAL(18, 8) NOT NULL,
    low_price DECIMAL(18, 8) NOT NULL,
    close_price DECIMAL(18, 8) NOT NULL,
    volume DECIMAL(24, 8) DEFAULT 0.0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_asset_exchange_tf_candle (asset_id, exchange_id, timeframe, candle_time),
    FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE CASCADE,
    FOREIGN KEY (exchange_id) REFERENCES exchanges(id) ON DELETE CASCADE
);

-- Table 6: Per-User Watchlist & Portfolio Holdings (Isolates watchlist membership, pinning, ordering, and portfolio per user)
CREATE TABLE IF NOT EXISTS user_watchlist (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    asset_id INT UNSIGNED NOT NULL,
    sort_order INT UNSIGNED NOT NULL DEFAULT 0,
    is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
    holding_qty DECIMAL(18, 8) NULL DEFAULT NULL,
    avg_cost DECIMAL(18, 8) NULL DEFAULT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_user_asset_watchlist (user_id, asset_id),
    INDEX idx_user_watchlist_order (user_id, is_pinned DESC, sort_order ASC),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE CASCADE
);

-- Table 7: Alert Events & Audit Trail (Solves C1 / C9 visibility)
CREATE TABLE IF NOT EXISTS alert_events (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    alert_id INT UNSIGNED NOT NULL,
    event_type ENUM('CREATED', 'TRIGGERED', 'RE-ARMED', 'NOTIFIED', 'FAILED') NOT NULL,
    price_at_event DECIMAL(18, 8) NULL,
    metric_value DECIMAL(18, 8) NULL,
    message VARCHAR(255) NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_alert_events_alert_id (alert_id),
    INDEX idx_alert_events_created_at (created_at),
    FOREIGN KEY (alert_id) REFERENCES price_alerts(id) ON DELETE CASCADE
);

-- Table 8: Per-User Notification Preferences (Default channel, quiet hours, encrypted targets)
CREATE TABLE IF NOT EXISTS user_notification_preferences (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL UNIQUE,
    default_channel VARCHAR(20) NOT NULL DEFAULT 'IN_APP',
    telegram_target VARCHAR(500) NULL,
    discord_target VARCHAR(500) NULL,
    email_target VARCHAR(255) NULL,
    quiet_hours_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    quiet_hours_start TIME NULL DEFAULT '22:00:00',
    quiet_hours_end TIME NULL DEFAULT '07:00:00',
    timezone VARCHAR(50) NOT NULL DEFAULT 'Asia/Singapore',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Table 9: Notification Delivery Log & Retry Tracking (Backoff retry, delivery status, encrypted target)
CREATE TABLE IF NOT EXISTS notification_log (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    alert_id INT UNSIGNED NULL,
    user_id INT UNSIGNED NOT NULL,
    channel VARCHAR(20) NOT NULL,
    recipient_target VARCHAR(500) NULL,
    status ENUM('PENDING', 'SENT', 'FAILED', 'RETRYING', 'SUPPRESSED') NOT NULL DEFAULT 'PENDING',
    attempt_count INT UNSIGNED NOT NULL DEFAULT 0,
    max_attempts INT UNSIGNED NOT NULL DEFAULT 3,
    next_retry_at DATETIME NULL,
    last_error TEXT NULL,
    message_payload TEXT NULL,
    sent_at DATETIME NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_notif_user_status (user_id, status),
    INDEX idx_notif_retry (status, next_retry_at),
    FOREIGN KEY (alert_id) REFERENCES price_alerts(id) ON DELETE SET NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Table 10: Personal API Tokens (Scoped, revocable tokens for external automation & REST API)
CREATE TABLE IF NOT EXISTS api_tokens (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    name VARCHAR(100) NOT NULL,
    token_prefix VARCHAR(16) NOT NULL,
    token_hash VARCHAR(64) NOT NULL,
    scopes VARCHAR(255) NOT NULL DEFAULT 'read:alerts',
    last_used_at DATETIME NULL,
    expires_at DATETIME NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_api_tokens_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_api_tokens_hash (token_hash),
    INDEX idx_api_tokens_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table 11: Asset Analysis Reports (Multi-dimensional technical, 200W SMA, sentiment & risk scoring)
CREATE TABLE IF NOT EXISTS asset_analysis_reports (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    asset_id INT UNSIGNED NOT NULL,
    user_id INT UNSIGNED NOT NULL,
    overall_score INT UNSIGNED NOT NULL,
    overall_signal ENUM('STRONG_BUY', 'BUY', 'NEUTRAL', 'SELL', 'STRONG_SELL') NOT NULL,
    technical_score INT UNSIGNED NOT NULL,
    sentiment_score INT UNSIGNED NOT NULL,
    risk_level ENUM('LOW', 'MODERATE', 'HIGH', 'EXTREME') NOT NULL,
    sma_200w DECIMAL(18, 8) NULL,
    is_below_200w_sma BOOLEAN NOT NULL DEFAULT FALSE,
    support_price DECIMAL(18, 8) NULL,
    resistance_price DECIMAL(18, 8) NULL,
    stop_loss_price DECIMAL(18, 8) NULL,
    summary_text TEXT NOT NULL,
    metrics_json LONGTEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_reports_asset (asset_id, created_at DESC),
    INDEX idx_reports_user (user_id),
    CONSTRAINT fk_reports_asset FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE CASCADE,
    CONSTRAINT fk_reports_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table 12: Gunbot Quant Trading Strategy Presets
CREATE TABLE IF NOT EXISTS trading_strategies (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    name VARCHAR(100) NOT NULL,
    strategy_code VARCHAR(50) NOT NULL,
    timeframe ENUM('15m', '1h', '4h', '1d', '1w') NOT NULL DEFAULT '1d',
    params_json LONGTEXT NOT NULL,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_strategies_user (user_id, created_at DESC),
    CONSTRAINT fk_strategies_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table 13: Gunbot Quant Backtest Simulation Runs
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


