/**
 * Daily cron: fetch AAL options chain (next 4 weeks) and store in database.
 * Usage: node scripts/fetchOptionsCron.js
 * Env: OPTIONS_SYMBOL (default AAL), OPTIONS_DAYS_AHEAD (default 28)
 */
require('dotenv').config();
const { fetchAndStoreOptionsChain } = require('../services/optionsIngestionService');

const SYMBOL = (process.env.OPTIONS_SYMBOL || 'AAL').toUpperCase();
const DAYS_AHEAD = parseInt(process.env.OPTIONS_DAYS_AHEAD || '28', 10);

async function main() {
  console.log(`[${new Date().toISOString()}] Fetching options for ${SYMBOL} (${DAYS_AHEAD} days ahead)...`);
  const result = await fetchAndStoreOptionsChain(SYMBOL, DAYS_AHEAD);
  console.log('Done:', JSON.stringify(result));
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('fetchOptionsCron failed:', err);
    process.exit(1);
  });
