-- Create database (run this in PostgreSQL as superuser)
-- CREATE DATABASE stock_options;

-- Connect to stock_options database and run the following:

-- Create users table
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create stocks table
CREATE TABLE IF NOT EXISTS stocks (
    id SERIAL PRIMARY KEY,
    symbol VARCHAR(10) UNIQUE NOT NULL,
    company_name VARCHAR(255) NOT NULL,
    current_price DECIMAL(10,2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create options table
CREATE TABLE IF NOT EXISTS options (
    id SERIAL PRIMARY KEY,
    stock_id INTEGER REFERENCES stocks(id),
    option_type VARCHAR(4) CHECK (option_type IN ('CALL', 'PUT')),
    strike_price DECIMAL(10,2) NOT NULL,
    expiration_date DATE NOT NULL,
    current_price DECIMAL(10,2),
    volume INTEGER DEFAULT 0,
    open_interest INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create user_portfolios table
CREATE TABLE IF NOT EXISTS user_portfolios (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    option_id INTEGER REFERENCES options(id),
    quantity INTEGER NOT NULL,
    purchase_price DECIMAL(10,2) NOT NULL,
    purchase_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert sample data
INSERT INTO stocks (symbol, company_name, current_price) VALUES
    ('AAPL', 'Apple Inc.', 150.00),
    ('GOOGL', 'Alphabet Inc.', 2800.00),
    ('MSFT', 'Microsoft Corporation', 300.00),
    ('TSLA', 'Tesla Inc.', 800.00)
ON CONFLICT (symbol) DO NOTHING;

-- Create decision tree tables
CREATE TABLE IF NOT EXISTS decision_trees (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS decision_tree_questions (
    id SERIAL PRIMARY KEY,
    tree_id INTEGER REFERENCES decision_trees(id) ON DELETE CASCADE,
    question_id INTEGER NOT NULL,
    question_text TEXT NOT NULL,
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(tree_id, question_id)
);

CREATE TABLE IF NOT EXISTS decision_tree_options (
    id SERIAL PRIMARY KEY,
    question_id INTEGER REFERENCES decision_tree_questions(id) ON DELETE CASCADE,
    option_id VARCHAR(50) NOT NULL,
    option_text TEXT NOT NULL,
    next_question_id INTEGER,
    result_key VARCHAR(100),
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(question_id, option_id)
);

CREATE TABLE IF NOT EXISTS decision_tree_results (
    id SERIAL PRIMARY KEY,
    tree_id INTEGER REFERENCES decision_trees(id) ON DELETE CASCADE,
    result_key VARCHAR(100) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(tree_id, result_key)
);

CREATE TABLE IF NOT EXISTS decision_tree_sessions (
    id SERIAL PRIMARY KEY,
    tree_id INTEGER REFERENCES decision_trees(id),
    session_id VARCHAR(255) NOT NULL,
    answers JSONB NOT NULL,
    final_result VARCHAR(255),
    completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_options_stock_id ON options(stock_id);
CREATE INDEX IF NOT EXISTS idx_options_expiration ON options(expiration_date);
CREATE INDEX IF NOT EXISTS idx_portfolios_user_id ON user_portfolios(user_id);

-- Decision tree indexes
CREATE INDEX IF NOT EXISTS idx_decision_tree_questions_tree_id ON decision_tree_questions(tree_id);
CREATE INDEX IF NOT EXISTS idx_decision_tree_options_question_id ON decision_tree_options(question_id);
CREATE INDEX IF NOT EXISTS idx_decision_tree_results_tree_id ON decision_tree_results(tree_id);
CREATE INDEX IF NOT EXISTS idx_decision_tree_sessions_tree_id ON decision_tree_sessions(tree_id);
CREATE INDEX IF NOT EXISTS idx_decision_tree_sessions_session_id ON decision_tree_sessions(session_id);

-- Insert default decision tree
INSERT INTO decision_trees (id, name, description) VALUES 
    (1, 'Stock Options Decision Tree', 'Default decision tree for stock options trading recommendations')
ON CONFLICT (id) DO NOTHING;

