-- Tables for fundamentals, historical, sector, competitors - all DB-sourced data
-- Run after setup.sql

-- Raw API responses: Store FULL response from external sources before parsing
CREATE TABLE IF NOT EXISTS raw_api_data (
    id SERIAL PRIMARY KEY,
    symbol VARCHAR(10) NOT NULL,
    data_type VARCHAR(50) NOT NULL,
    source VARCHAR(50) NOT NULL DEFAULT 'yahoo_finance',
    raw_payload JSONB NOT NULL,
    fetch_params JSONB,
    fetched_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(symbol, data_type)
);

CREATE INDEX IF NOT EXISTS idx_raw_api_data_symbol_type ON raw_api_data(symbol, data_type);

-- Historical price data (parsed from raw_api_data → stored here)
CREATE TABLE IF NOT EXISTS stock_historical (
    id SERIAL PRIMARY KEY,
    symbol VARCHAR(10) NOT NULL,
    trade_date DATE NOT NULL,
    open_price DECIMAL(14,4),
    high_price DECIMAL(14,4),
    low_price DECIMAL(14,4),
    close_price DECIMAL(14,4),
    volume BIGINT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(symbol, trade_date)
);

-- Stock fundamentals (from external API → stored here)
CREATE TABLE IF NOT EXISTS stock_fundamentals (
    id SERIAL PRIMARY KEY,
    symbol VARCHAR(10) UNIQUE NOT NULL,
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
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Sector & industry (from external API → stored here)
CREATE TABLE IF NOT EXISTS stock_sector (
    id SERIAL PRIMARY KEY,
    symbol VARCHAR(10) UNIQUE NOT NULL,
    sector VARCHAR(100),
    industry VARCHAR(150),
    website VARCHAR(500),
    employees INTEGER,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Competitors / related symbols (from external API → stored here)
CREATE TABLE IF NOT EXISTS stock_competitors (
    id SERIAL PRIMARY KEY,
    symbol VARCHAR(10) NOT NULL,
    competitor_symbol VARCHAR(10) NOT NULL,
    competitor_name VARCHAR(255),
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(symbol, competitor_symbol)
);

-- Ingestion log (track when data was last fetched)
CREATE TABLE IF NOT EXISTS data_ingestion_log (
    id SERIAL PRIMARY KEY,
    symbol VARCHAR(10) NOT NULL,
    data_type VARCHAR(50) NOT NULL,
    records_updated INTEGER DEFAULT 0,
    last_ingested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(symbol, data_type)
);

CREATE INDEX IF NOT EXISTS idx_stock_historical_symbol_date ON stock_historical(symbol, trade_date);
CREATE INDEX IF NOT EXISTS idx_stock_competitors_symbol ON stock_competitors(symbol);
