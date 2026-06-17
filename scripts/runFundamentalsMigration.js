/**
 * Run fundamentals database migration (creates stock_historical, stock_fundamentals, etc.)
 * Usage: node scripts/runFundamentalsMigration.js
 */
const path = require('path');
const { createPool, getDatabaseDir, runSqlFile } = require('../lib/db');
require('dotenv').config();

async function run() {
  const pool = createPool();
  const baseDir = getDatabaseDir();
  try {
    await runSqlFile(pool, path.join(baseDir, 'fundamentals.sql'));
    await runSqlFile(pool, path.join(baseDir, 'raw_api_migration.sql'));
    console.log('Fundamentals + raw_api_data migration completed successfully.');
  } finally {
    await pool.end();
  }
  process.exit(0);
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
