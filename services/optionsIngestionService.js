/**
 * Options Ingestion Service - Fetch options chain from Yahoo Finance → options_chain table
 */

const { createPool } = require('../lib/db');
require('dotenv').config();

let yahooFinance;
try {
  const yf = require('yahoo-finance2');
  yahooFinance = typeof yf.default === 'function' ? new yf.default() : yf;
} catch (e) {
  console.warn('yahoo-finance2 not available:', e.message);
}

const pool = createPool();

function round(n, decimals = 4) {
  if (n == null || isNaN(n)) return null;
  const factor = Math.pow(10, decimals);
  return Math.round(n * factor) / factor;
}

function formatExpiration(val) {
  if (!val) return null;
  if (typeof val === 'number') return new Date(val * 1000).toISOString().split('T')[0];
  if (val instanceof Date) return val.toISOString().split('T')[0];
  return String(val).substring(0, 10);
}

function expirationWithinDays(expirationStr, daysAhead) {
  const exp = new Date(expirationStr + 'T00:00:00');
  const cutoff = new Date();
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() + daysAhead);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return exp >= today && exp <= cutoff;
}

function normalizeContract(symbol, expiration, optionType, opt, underlyingPrice) {
  return [
    symbol,
    expiration,
    round(opt.strike ?? 0, 4),
    optionType,
    round(opt.lastPrice ?? opt.last),
    round(opt.bid),
    round(opt.ask),
    opt.volume ?? 0,
    opt.openInterest ?? 0,
    opt.impliedVolatility != null ? round(opt.impliedVolatility, 6) : null,
    opt.inTheMoney ? 1 : 0,
    round(underlyingPrice, 4)
  ];
}

async function upsertContract(client, params) {
  await client.query(
    `INSERT INTO options_chain (
       symbol, expiration_date, strike_price, option_type, last_price, bid, ask,
       volume, open_interest, implied_volatility, in_the_money, underlying_price, fetched_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW())
     ON CONFLICT (symbol, expiration_date, strike_price, option_type) DO UPDATE SET
       last_price = EXCLUDED.last_price,
       bid = EXCLUDED.bid,
       ask = EXCLUDED.ask,
       volume = EXCLUDED.volume,
       open_interest = EXCLUDED.open_interest,
       implied_volatility = EXCLUDED.implied_volatility,
       in_the_money = EXCLUDED.in_the_money,
       underlying_price = EXCLUDED.underlying_price,
       fetched_at = NOW(),
       updated_at = NOW()`,
    params
  );
}

/**
 * Fetch options for symbol and upsert contracts expiring within daysAhead (default 28).
 */
async function fetchAndStoreOptionsChain(symbol, daysAhead = 28) {
  if (!yahooFinance?.options) {
    throw new Error('yahoo-finance2 options module is not available');
  }

  const sym = symbol.toUpperCase();
  const [quote, optionsData] = await Promise.all([
    yahooFinance.quote(sym),
    yahooFinance.options(sym)
  ]);

  const underlyingPrice = quote.regularMarketPrice ?? quote.price ?? 0;

  if (!optionsData?.options?.length) {
    return { symbol: sym, records: 0, expirations: 0, underlying_price: round(underlyingPrice, 2) };
  }

  const client = await pool.connect();
  let count = 0;
  let expCount = 0;

  try {
    for (const expBlock of optionsData.options) {
      const expiration = formatExpiration(expBlock.expirationDate ?? expBlock.expiration);
      if (!expiration || !expirationWithinDays(expiration, daysAhead)) continue;

      expCount++;
      const calls = expBlock.calls || [];
      const puts = expBlock.puts || [];

      for (const call of calls) {
        await upsertContract(client, normalizeContract(sym, expiration, 'CALL', call, underlyingPrice));
        count++;
      }
      for (const put of puts) {
        await upsertContract(client, normalizeContract(sym, expiration, 'PUT', put, underlyingPrice));
        count++;
      }
    }

    await client.query(
      `INSERT INTO data_ingestion_log (symbol, data_type, records_updated, last_ingested_at)
       VALUES ($1, 'options_chain', $2, NOW())
       ON CONFLICT (symbol, data_type) DO UPDATE SET
         records_updated = $2,
         last_ingested_at = NOW()`,
      [sym, count]
    );
  } finally {
    client.release();
  }

  return {
    symbol: sym,
    records: count,
    expirations: expCount,
    underlying_price: round(underlyingPrice, 2),
    days_ahead: daysAhead
  };
}

module.exports = {
  fetchAndStoreOptionsChain
};
