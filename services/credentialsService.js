/**
 * Credentials Vault Service - Store and retrieve logins/passwords (encrypted)
 * Uses AES-256-GCM. Passwords are NEVER stored in plain text.
 */

const crypto = require('crypto');
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;  // 96 bits recommended for GCM
const AUTH_TAG_LENGTH = 16;
const SALT_LENGTH = 32;
const KEY_LENGTH = 32;

/**
 * Get encryption key from env. Must be 32 bytes (64 hex chars) for AES-256.
 * If not set, derives from a default - SET CREDENTIALS_ENCRYPTION_KEY in production!
 */
function getEncryptionKey() {
  const key = process.env.CREDENTIALS_ENCRYPTION_KEY;
  if (key && key.length >= 64 && /^[a-fA-F0-9]+$/.test(key)) {
    return Buffer.from(key.slice(0, 64), 'hex');
  }
  return crypto.scryptSync('stock-options-default-key-change-me', 'salt', 32);
}

/**
 * Encrypt a plain text password
 */
function encrypt(plainText) {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  let encrypted = cipher.update(plainText, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag();
  return iv.toString('hex') + ':' + authTag.toString('hex') + ':' + encrypted;
}

/**
 * Decrypt an encrypted password
 */
function decrypt(encrypted) {
  try {
    const parts = encrypted.split(':');
    if (parts.length !== 3) throw new Error('Invalid encrypted format');
    const iv = Buffer.from(parts[0], 'hex');
    const authTag = Buffer.from(parts[1], 'hex');
    const encryptedText = parts[2];
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);
    return decipher.update(encryptedText, 'hex', 'utf8') + decipher.final('utf8');
  } catch (e) {
    return null;
  }
}

function credentialsService(pool) {
  return {
    async getAll() {
      const res = await pool.query(
        `SELECT id, label, service_name, username, '••••••••' as password_masked, url, notes, created_at, updated_at
         FROM credentials_vault ORDER BY label ASC`
      );
      return res.rows;
    },

    async getById(id, includePassword = false) {
      const res = await pool.query('SELECT * FROM credentials_vault WHERE id = $1', [id]);
      const row = res.rows[0];
      if (!row) return null;
      if (includePassword && row.encrypted_password) {
        row.password = decrypt(row.encrypted_password);
      }
      delete row.encrypted_password;
      return row;
    },

    async create(data) {
      const { label, service_name, username, password, url, notes } = data;
      if (!label || !password) throw new Error('Label and password are required');
      const encrypted = encrypt(password);
      const res = await pool.query(
        `INSERT INTO credentials_vault (label, service_name, username, encrypted_password, url, notes, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, NOW())
         RETURNING id, label, service_name, username, url, notes, created_at`,
        [label || '', service_name || '', username || '', encrypted, url || '', notes || '']
      );
      return res.rows[0];
    },

    async update(id, data) {
      const { label, service_name, username, password, url, notes } = data;
      const existing = await pool.query('SELECT encrypted_password FROM credentials_vault WHERE id = $1', [id]);
      if (!existing.rows[0]) return null;
      const encrypted = password ? encrypt(password) : existing.rows[0].encrypted_password;
      const res = await pool.query(
        `UPDATE credentials_vault SET
          label = COALESCE($2, label),
          service_name = COALESCE($3, service_name),
          username = COALESCE($4, username),
          encrypted_password = $5,
          url = COALESCE($6, url),
          notes = COALESCE($7, notes),
          updated_at = NOW()
         WHERE id = $1
         RETURNING id, label, service_name, username, url, notes, updated_at`,
        [id, label, service_name, username, encrypted, url, notes]
      );
      return res.rows[0];
    },

    async delete(id) {
      const res = await pool.query('DELETE FROM credentials_vault WHERE id = $1 RETURNING id', [id]);
      return res.rows[0];
    }
  };
}

module.exports = { credentialsService, encrypt, decrypt };
