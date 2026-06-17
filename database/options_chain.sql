-- Options chain data (parsed from Yahoo Finance, stored for DB-backed views)
-- Run after setup.sql / fundamentals.sql

CREATE TABLE IF NOT EXISTS options_chain (
    id SERIAL PRIMARY KEY,
    symbol VARCHAR(10) NOT NULL,
    expiration_date DATE NOT NULL,
    strike_price DECIMAL(14,4) NOT NULL,
    option_type VARCHAR(4) NOT NULL CHECK (option_type IN ('CALL', 'PUT')),
    last_price DECIMAL(14,4),
    bid DECIMAL(14,4),
    ask DECIMAL(14,4),
    volume INT DEFAULT 0,
    open_interest INT DEFAULT 0,
    implied_volatility DECIMAL(12,6),
    in_the_money BOOLEAN DEFAULT FALSE,
    underlying_price DECIMAL(14,4),
    fetched_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(symbol, expiration_date, strike_price, option_type)
);

CREATE INDEX IF NOT EXISTS idx_options_chain_symbol_exp ON options_chain(symbol, expiration_date);
CREATE INDEX IF NOT EXISTS idx_options_chain_fetched ON options_chain(symbol, fetched_at);
