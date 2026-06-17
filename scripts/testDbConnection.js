/**
 * Quick MySQL/PostgreSQL connection test.
 * Usage: node scripts/testDbConnection.js
 */
require('dotenv').config();
const { createPool, useMySQL, getDbConfig } = require('../lib/db');

async function main() {
  const config = getDbConfig();
  console.log(`Testing ${useMySQL() ? 'MySQL' : 'PostgreSQL'} connection...`);
  console.log({ host: config.host, port: config.port, database: config.database, user: config.user });

  const pool = createPool();
  try {
    const res = await pool.query('SELECT NOW() AS now');
    console.log('Connection OK:', res.rows[0]);
    const tables = await pool.query(
      useMySQL()
        ? "SHOW TABLES"
        : "SELECT tablename FROM pg_tables WHERE schemaname = 'public' LIMIT 5"
    );
    console.log('Sample tables:', res.rows.length ? tables.rows.slice(0, 5) : tables.rows);
  } catch (err) {
    console.error('Connection FAILED:', err.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

main();
