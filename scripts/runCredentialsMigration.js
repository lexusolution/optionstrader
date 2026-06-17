const path = require('path');
const { createPool, getDatabaseDir, runSqlFile } = require('../lib/db');
require('dotenv').config();

async function run() {
  const pool = createPool();
  const sqlPath = path.join(getDatabaseDir(), 'credentials_vault.sql');
  try {
    await runSqlFile(pool, sqlPath);
    console.log('Credentials vault migration completed successfully.');
  } finally {
    await pool.end();
  }
  process.exit(0);
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
