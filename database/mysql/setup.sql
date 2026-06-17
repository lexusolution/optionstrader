-- MySQL schema for Stock Options (run via phpMyAdmin or npm run setup-db)

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stocks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    symbol VARCHAR(10) UNIQUE NOT NULL,
    company_name VARCHAR(255) NOT NULL,
    current_price DECIMAL(10,2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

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
    FOREIGN KEY (stock_id) REFERENCES stocks(id)
);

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
);

INSERT IGNORE INTO stocks (symbol, company_name, current_price) VALUES
    ('AAPL', 'Apple Inc.', 150.00),
    ('GOOGL', 'Alphabet Inc.', 2800.00),
    ('MSFT', 'Microsoft Corporation', 300.00),
    ('TSLA', 'Tesla Inc.', 800.00);

CREATE TABLE IF NOT EXISTS decision_trees (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    is_active TINYINT(1) DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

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
);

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
);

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
);

CREATE TABLE IF NOT EXISTS decision_tree_sessions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tree_id INT,
    session_id VARCHAR(255) NOT NULL,
    answers JSON NOT NULL,
    final_result VARCHAR(255),
    completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (tree_id) REFERENCES decision_trees(id)
);

CREATE INDEX idx_options_stock_id ON options(stock_id);
CREATE INDEX idx_options_expiration ON options(expiration_date);
CREATE INDEX idx_portfolios_user_id ON user_portfolios(user_id);
CREATE INDEX idx_decision_tree_questions_tree_id ON decision_tree_questions(tree_id);
CREATE INDEX idx_decision_tree_options_question_id ON decision_tree_options(question_id);
CREATE INDEX idx_decision_tree_results_tree_id ON decision_tree_results(tree_id);
CREATE INDEX idx_decision_tree_sessions_tree_id ON decision_tree_sessions(tree_id);
CREATE INDEX idx_decision_tree_sessions_session_id ON decision_tree_sessions(session_id);

INSERT IGNORE INTO decision_trees (id, name, description) VALUES
    (1, 'Stock Options Decision Tree', 'Default decision tree for stock options trading recommendations');
