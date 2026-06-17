-- Raw API response storage - full data from external sources before parsing
-- Run: psql -d optionstrader -f database/raw_api_migration.sql

CREATE TABLE IF NOT EXISTS raw_api_data (
    id SERIAL PRIMARY KEY,
    symbol VARCHAR(10) NOT NULL,
    data_type VARCHAR(50) NOT NULL,
    source VARCHAR(50) DEFAULT 'yahoo_finance',
    raw_payload JSONB NOT NULL,
    fetched_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(symbol, data_type)
);

CREATE INDEX IF NOT EXISTS idx_raw_api_data_symbol_type ON raw_api_data(symbol, data_type);
CREATE INDEX IF NOT EXISTS idx_raw_api_data_fetched ON raw_api_data(fetched_at);
