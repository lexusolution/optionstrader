-- MySQL credentials vault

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
);

CREATE INDEX idx_credentials_vault_service ON credentials_vault(service_name);
CREATE INDEX idx_credentials_vault_label ON credentials_vault(label);
