-- MySQL options chain table (run after setup.sql / fundamentals.sql)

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
