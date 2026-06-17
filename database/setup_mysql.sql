-- Stock Options — MySQL schema (import via phpMyAdmin)
-- Database must already exist (create in cPanel → MySQL Databases).
-- Select your database, then Import this file.

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ---------------------------------------------------------------------------
-- Core tables
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS stocks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    symbol VARCHAR(10) NOT NULL UNIQUE,
    company_name VARCHAR(255) NOT NULL,
    current_price DECIMAL(10,2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS options (
    id INT AUTO_INCREMENT PRIMARY KEY,
    stock_id INT,
    option_type VARCHAR(4),
    strike_price DECIMAL(10,2) NOT NULL,
    expiration_date DATE NOT NULL,
    current_price DECIMAL(10,2),
    volume INT DEFAULT 0,
    open_interest INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (stock_id) REFERENCES stocks(id),
    CHECK (option_type IN ('CALL', 'PUT'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS user_portfolios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    option_id INT,
    quantity INT NOT NULL,
    purchase_price DECIMAL(10,2) NOT NULL,
    purchase_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (option_id) REFERENCES options(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO stocks (symbol, company_name, current_price) VALUES
    ('AAPL', 'Apple Inc.', 150.00),
    ('GOOGL', 'Alphabet Inc.', 2800.00),
    ('MSFT', 'Microsoft Corporation', 300.00),
    ('TSLA', 'Tesla Inc.', 800.00);

-- ---------------------------------------------------------------------------
-- Decision tree
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS decision_trees (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    is_active TINYINT(1) DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS decision_tree_questions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tree_id INT,
    question_id INT NOT NULL,
    question_text TEXT NOT NULL,
    display_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_tree_question (tree_id, question_id),
    FOREIGN KEY (tree_id) REFERENCES decision_trees(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS decision_tree_options (
    id INT AUTO_INCREMENT PRIMARY KEY,
    question_id INT,
    option_id VARCHAR(50) NOT NULL,
    option_text TEXT NOT NULL,
    next_question_id INT,
    result_key VARCHAR(100),
    display_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_question_option (question_id, option_id),
    FOREIGN KEY (question_id) REFERENCES decision_tree_questions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS decision_tree_results (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tree_id INT,
    result_key VARCHAR(100) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_tree_result (tree_id, result_key),
    FOREIGN KEY (tree_id) REFERENCES decision_trees(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS decision_tree_sessions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tree_id INT,
    session_id VARCHAR(255) NOT NULL,
    answers JSON NOT NULL,
    final_result VARCHAR(255),
    completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (tree_id) REFERENCES decision_trees(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO decision_trees (id, name, description) VALUES
    (1, 'Stock Options Decision Tree', 'Default decision tree for stock options trading recommendations');

CREATE INDEX idx_options_stock_id ON options(stock_id);
CREATE INDEX idx_options_expiration ON options(expiration_date);
CREATE INDEX idx_portfolios_user_id ON user_portfolios(user_id);
CREATE INDEX idx_decision_tree_questions_tree_id ON decision_tree_questions(tree_id);
CREATE INDEX idx_decision_tree_options_question_id ON decision_tree_options(question_id);
CREATE INDEX idx_decision_tree_results_tree_id ON decision_tree_results(tree_id);
CREATE INDEX idx_decision_tree_sessions_tree_id ON decision_tree_sessions(tree_id);
CREATE INDEX idx_decision_tree_sessions_session_id ON decision_tree_sessions(session_id);

-- ---------------------------------------------------------------------------
-- Fundamentals & market data
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS raw_api_data (
    id INT AUTO_INCREMENT PRIMARY KEY,
    symbol VARCHAR(10) NOT NULL,
    data_type VARCHAR(50) NOT NULL,
    source VARCHAR(50) NOT NULL DEFAULT 'yahoo_finance',
    raw_payload JSON NOT NULL,
    fetch_params JSON,
    fetched_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_symbol_type (symbol, data_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_raw_api_data_symbol_type ON raw_api_data(symbol, data_type);
CREATE INDEX idx_raw_api_data_fetched ON raw_api_data(fetched_at);

CREATE TABLE IF NOT EXISTS stock_historical (
    id INT AUTO_INCREMENT PRIMARY KEY,
    symbol VARCHAR(10) NOT NULL,
    trade_date DATE NOT NULL,
    open_price DECIMAL(14,4),
    high_price DECIMAL(14,4),
    low_price DECIMAL(14,4),
    close_price DECIMAL(14,4),
    volume BIGINT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_symbol_date (symbol, trade_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS stock_fundamentals (
    id INT AUTO_INCREMENT PRIMARY KEY,
    symbol VARCHAR(10) NOT NULL UNIQUE,
    company_name VARCHAR(255),
    market_cap BIGINT,
    trailing_pe DECIMAL(12,4),
    forward_pe DECIMAL(12,4),
    eps DECIMAL(12,4),
    revenue BIGINT,
    profit_margin DECIMAL(10,4),
    operating_margin DECIMAL(10,4),
    dividend_yield DECIMAL(8,4),
    beta DECIMAL(8,4),
    fifty_two_week_high DECIMAL(14,4),
    fifty_two_week_low DECIMAL(14,4),
    shares_outstanding BIGINT,
    book_value DECIMAL(14,4),
    price_to_book DECIMAL(10,4),
    current_price DECIMAL(14,4),
    long_business_summary TEXT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS stock_sector (
    id INT AUTO_INCREMENT PRIMARY KEY,
    symbol VARCHAR(10) NOT NULL UNIQUE,
    sector VARCHAR(100),
    industry VARCHAR(150),
    website VARCHAR(500),
    employees INT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS stock_competitors (
    id INT AUTO_INCREMENT PRIMARY KEY,
    symbol VARCHAR(10) NOT NULL,
    competitor_symbol VARCHAR(10) NOT NULL,
    competitor_name VARCHAR(255),
    display_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_symbol_competitor (symbol, competitor_symbol)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS data_ingestion_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    symbol VARCHAR(10) NOT NULL,
    data_type VARCHAR(50) NOT NULL,
    records_updated INT DEFAULT 0,
    last_ingested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_symbol_datatype (symbol, data_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_stock_historical_symbol_date ON stock_historical(symbol, trade_date);
CREATE INDEX idx_stock_competitors_symbol ON stock_competitors(symbol);

-- ---------------------------------------------------------------------------
-- Options chain (daily cron ingestion)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS options_chain (
    id INT AUTO_INCREMENT PRIMARY KEY,
    symbol VARCHAR(10) NOT NULL,
    expiration_date DATE NOT NULL,
    strike_price DECIMAL(14,4) NOT NULL,
    option_type VARCHAR(4) NOT NULL,
    last_price DECIMAL(14,4),
    bid DECIMAL(14,4),
    ask DECIMAL(14,4),
    volume INT DEFAULT 0,
    open_interest INT DEFAULT 0,
    implied_volatility DECIMAL(12,6),
    in_the_money TINYINT(1) DEFAULT 0,
    underlying_price DECIMAL(14,4),
    fetched_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_option_contract (symbol, expiration_date, strike_price, option_type),
    CHECK (option_type IN ('CALL', 'PUT'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_options_chain_symbol_exp ON options_chain(symbol, expiration_date);
CREATE INDEX idx_options_chain_fetched ON options_chain(symbol, fetched_at);

-- ---------------------------------------------------------------------------
-- Credentials vault
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS credentials_vault (
    id INT AUTO_INCREMENT PRIMARY KEY,
    label VARCHAR(255) NOT NULL,
    service_name VARCHAR(100),
    username VARCHAR(255),
    encrypted_password TEXT NOT NULL,
    url VARCHAR(500),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_credentials_vault_service ON credentials_vault(service_name);
CREATE INDEX idx_credentials_vault_label ON credentials_vault(label);

SET FOREIGN_KEY_CHECKS = 1;
