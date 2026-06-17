/**
 * Database adapter — PostgreSQL (pg) or MySQL (mysql2) with a pg-compatible API.
 * Set DB_TYPE=mysql, MYSQL_HOST, or DB_PORT=3306 to use MySQL.
 */

function useMySQL() {
  const type = (process.env.DB_TYPE || '').toLowerCase();
  if (type === 'mysql' || type === 'mariadb') return true;
  if (type === 'postgres' || type === 'postgresql' || type === 'pg') return false;
  if (process.env.MYSQL_HOST) return true;
  if (String(process.env.DB_PORT || '') === '3306') return true;
  return false;
}

function getDbConfig() {
  return {
    user: process.env.DB_USER || (useMySQL() ? 'root' : 'postgres'),
    host: process.env.DB_HOST || process.env.MYSQL_HOST || 'localhost',
    database: process.env.DB_NAME || 'optionstrader',
    password: process.env.DB_PASSWORD || '',
    port: parseInt(process.env.DB_PORT || (useMySQL() ? '3306' : '5432'), 10),
  };
}

function convertPgSql(sql) {
  let text = sql.replace(/\$(\d+)/g, '?');

  const meta = {
    returning: null,
    table: null,
    whereClause: null,
    isInsert: false,
    isUpdate: false,
    isDelete: false,
  };

  const returningMatch = text.match(/\s+RETURNING\s+([\s\S]+?)$/i);
  if (returningMatch) {
    meta.returning = returningMatch[1].trim();
    text = text.replace(/\s+RETURNING\s+[\s\S]+?$/i, '');
  }

  const insertMatch = text.match(/^\s*INSERT\s+(?:IGNORE\s+)?INTO\s+`?(\w+)`?/i);
  if (insertMatch) {
    meta.isInsert = true;
    meta.table = insertMatch[1];
  }

  const updateMatch = text.match(/^\s*UPDATE\s+`?(\w+)`?/i);
  if (updateMatch) {
    meta.isUpdate = true;
    meta.table = updateMatch[1];
    const whereMatch = text.match(/\sWHERE\s+([\s\S]+?)$/i);
    if (whereMatch) meta.whereClause = whereMatch[1].trim();
  }

  const deleteMatch = text.match(/^\s*DELETE\s+FROM\s+`?(\w+)`?/i);
  if (deleteMatch) {
    meta.isDelete = true;
    meta.table = deleteMatch[1];
    const whereMatch = text.match(/\sWHERE\s+([\s\S]+?)$/i);
    if (whereMatch) meta.whereClause = whereMatch[1].trim();
  }

  if (/ON CONFLICT\s*\([^)]+\)\s*DO NOTHING/i.test(text)) {
    text = text.replace(/INSERT\s+INTO/i, 'INSERT IGNORE INTO');
    text = text.replace(/\s+ON CONFLICT\s*\([^)]+\)\s*DO NOTHING/i, '');
  }

  text = text.replace(
    /ON CONFLICT\s*\([^)]+\)\s*DO UPDATE SET/gi,
    'ON DUPLICATE KEY UPDATE'
  );
  text = text.replace(/EXCLUDED\.(\w+)/gi, 'VALUES($1)');

  meta.sql = text;
  return meta;
}

function whereParamsFromSql(sql, params) {
  const parts = sql.split(/\bWHERE\b/i);
  if (parts.length < 2) return [];
  const beforeWhere = parts[0];
  const beforeCount = (beforeWhere.match(/\?/g) || []).length;
  const wherePart = parts.slice(1).join('WHERE');
  const whereCount = (wherePart.match(/\?/g) || []).length;
  return (params || []).slice(beforeCount, beforeCount + whereCount);
}

async function fetchReturningRows(connection, meta, execResult, params, originalSql) {
  if (!meta.returning || !meta.table) return [];

  if (meta.isInsert && execResult.insertId) {
    const [rows] = await connection.execute(
      `SELECT ${meta.returning} FROM ${meta.table} WHERE id = ?`,
      [execResult.insertId]
    );
    return rows;
  }

  if (execResult.affectedRows === 0) return [];

  if (meta.isDelete && meta.whereClause) {
    const wp = whereParamsFromSql(originalSql.replace(/\$(\d+)/g, '?'), params);
    if (meta.returning.trim() === 'id' && wp.length === 1) {
      return [{ id: wp[0] }];
    }
    const [rows] = await connection.execute(
      `SELECT ${meta.returning} FROM ${meta.table} WHERE ${meta.whereClause}`,
      wp
    );
    return rows;
  }

  if (meta.isUpdate && meta.whereClause) {
    const wp = whereParamsFromSql(originalSql.replace(/\$(\d+)/g, '?'), params);
    const [rows] = await connection.execute(
      `SELECT ${meta.returning} FROM ${meta.table} WHERE ${meta.whereClause}`,
      wp
    );
    return rows;
  }

  return [];
}

function wrapMysqlConnection(connection) {
  const queryFn = async (sql, params) => {
    const trimmed = sql.trim().toUpperCase();
    if (trimmed === 'BEGIN') {
      await connection.beginTransaction();
      return { rows: [], rowCount: 0 };
    }
    if (trimmed === 'COMMIT') {
      await connection.commit();
      return { rows: [], rowCount: 0 };
    }
    if (trimmed === 'ROLLBACK') {
      await connection.rollback();
      return { rows: [], rowCount: 0 };
    }

    const meta = convertPgSql(sql);
    const [result] = await connection.execute(meta.sql, params || []);

    if (Array.isArray(result)) {
      return { rows: result, rowCount: result.length };
    }

    const rows = await fetchReturningRows(connection, meta, result, params, sql);
    return { rows, rowCount: result.affectedRows || 0 };
  };

  return {
    query: queryFn,
    release: () => connection.release(),
  };
}

function createMysqlPool(config) {
  const mysql = require('mysql2/promise');
  const pool = mysql.createPool({
    host: config.host,
    user: config.user,
    password: config.password,
    database: config.database,
    port: config.port,
    waitForConnections: true,
    connectionLimit: 10,
    multipleStatements: true,
  });

  return {
    dialect: 'mysql',
    query: async (sql, params) => {
      const conn = await pool.getConnection();
      try {
        return await wrapMysqlConnection(conn).query(sql, params);
      } finally {
        conn.release();
      }
    },
    connect: async () => {
      const conn = await pool.getConnection();
      return wrapMysqlConnection(conn);
    },
    end: () => pool.end(),
  };
}

function createPostgresPool(config) {
  const { Pool } = require('pg');
  const pool = new Pool({
    user: config.user,
    host: config.host,
    database: config.database,
    password: config.password,
    port: config.port,
  });
  pool.dialect = 'postgres';
  return pool;
}

function createPool() {
  const config = getDbConfig();
  const mysql = useMySQL();
  console.log(`Database dialect: ${mysql ? 'mysql' : 'postgres'}`, {
    host: config.host,
    database: config.database,
    port: config.port,
    user: config.user,
  });
  return mysql ? createMysqlPool(config) : createPostgresPool(config);
}

function getDatabaseDir() {
  const path = require('path');
  const base = path.join(__dirname, '..', 'database');
  return useMySQL() ? path.join(base, 'mysql') : base;
}

function splitSqlStatements(sqlContent) {
  return sqlContent
    .split(';')
    .map((stmt) => stmt.trim())
    .filter((stmt) => stmt.length > 0 && !stmt.startsWith('--'));
}

async function runSqlFile(pool, filePath) {
  const fs = require('fs');
  const sqlContent = fs.readFileSync(filePath, 'utf8');
  const statements = splitSqlStatements(sqlContent);
  for (const statement of statements) {
    if (!statement.trim()) continue;
    try {
      await pool.query(statement);
    } catch (error) {
      const skipCodes = ['42P07', '42710', 'ER_TABLE_EXISTS_ERROR', 'ER_DUP_KEYNAME', 'ER_DUP_ENTRY'];
      if (skipCodes.includes(error.code)) continue;
      throw error;
    }
  }
}

module.exports = {
  createPool,
  useMySQL,
  getDbConfig,
  getDatabaseDir,
  runSqlFile,
  splitSqlStatements,
};
