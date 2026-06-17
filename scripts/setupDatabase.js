const path = require('path');
const { createPool, getDatabaseDir, splitSqlStatements } = require('../lib/db');
require('dotenv').config();

async function setupDatabase() {
  const pool = createPool();

  try {
    console.log('Connecting to database...');
    await pool.query('SELECT NOW()');
    console.log('Database connected successfully');

    const sqlPath = path.join(getDatabaseDir(), 'setup.sql');
    const fs = require('fs');
    const sqlContent = fs.readFileSync(sqlPath, 'utf8');
    const statements = splitSqlStatements(sqlContent);

    console.log('Executing database schema...');

    for (const statement of statements) {
      if (!statement.trim()) continue;
      try {
        await pool.query(statement);
        console.log('✅ Executed statement successfully');
      } catch (error) {
        const skipCodes = ['42P07', '42710', 'ER_TABLE_EXISTS_ERROR', 'ER_DUP_KEYNAME', 'ER_DUP_ENTRY'];
        if (skipCodes.includes(error.code)) {
          console.log('⚠️  Object already exists, skipping...');
        } else {
          console.error('❌ Error executing statement:', error.message);
          console.error('Statement:', statement.substring(0, 100) + '...');
        }
      }
    }

    console.log('✅ Database schema setup completed!');
  } catch (error) {
    console.error('❌ Error setting up database:', error);
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  setupDatabase();
}

module.exports = { setupDatabase };
