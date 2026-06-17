/**
 * Run options_chain table migration
 * Usage: node scripts/runOptionsMigration.js
 */
const path = require('path');
const { createPool, getDatabaseDir, runSqlFile } = require('../lib/db');
require('dotenv').config();

async function run() {
  const pool = createPool();
  const baseDir = getDatabaseDir();
  try {
    await runSqlFile(pool, path.join(baseDir, 'options_chain.sql'));
    console.log('options_chain migration completed successfully.');
  } finally {
    await pool.end();
  }
  process.exit(0);
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
