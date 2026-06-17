-- MySQL raw API storage (included in fundamentals.sql; kept for parity)

CREATE TABLE IF NOT EXISTS raw_api_data (
    id INT AUTO_INCREMENT PRIMARY KEY,
    symbol VARCHAR(10) NOT NULL,
    data_type VARCHAR(50) NOT NULL,
    source VARCHAR(50) DEFAULT 'yahoo_finance',
    raw_payload JSON NOT NULL,
    fetched_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_symbol_type (symbol, data_type)
);

CREATE INDEX idx_raw_api_data_symbol_type ON raw_api_data(symbol, data_type);
CREATE INDEX idx_raw_api_data_fetched ON raw_api_data(fetched_at);
