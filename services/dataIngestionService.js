/**
 * =============================================================================
 * DATA INGESTION SERVICE - Two-Stage Pipeline
 * =============================================================================
 *
 * PURPOSE:
 *   Fetches data from external APIs (Yahoo Finance) and stores it in our database.
 *   We use a TWO-STAGE approach: (1) Store raw JSON, (2) Parse into structured tables.
 *
 * WHY TWO STAGES?
 *   - Raw storage = full audit trail of what the API returned
 *   - If we change our parse logic or table schema, we can re-parse without re-fetching
 *   - No data loss: we keep the complete API response forever
 *
 * FLOW:
 *   Stage 1: fetchAndStoreXxx() → calls Yahoo API → storeRawResponse() → raw_api_data
 *   Stage 2: parseRawXxx() → read from raw_api_data → INSERT into stock_historical, etc.
 *
 * DATA TYPES:
 *   - historical: OHLCV price history (array of {date, open, high, low, close, volume})
 *   - quoteSummary: Fundamentals, sector, industry (object with summaryProfile, etc.)
 *   - recommendationsBySymbol: Similar/competitor symbols (object with recommendedSymbols[])
 *
 * LEARNING: This is a classic ETL pattern: Extract (API) → Transform (parse) → Load (DB).
 * =============================================================================
 */

const { createPool } = require('../lib/db');
require('dotenv').config();

// Yahoo Finance library - may be v2 or v3 API; we detect and use the right one
let yahooFinance;
try {
  const yf = require('yahoo-finance2');
  yahooFinance = typeof yf.default === 'function' ? new yf.default() : yf;
} catch (e) {
  console.warn('yahoo-finance2 not available:', e.message);
}

const pool = createPool();

const SOURCE = 'yahoo_finance';

function parseJsonField(value) {
  if (value == null) return null;
  if (typeof value === 'object') return value;
  return JSON.parse(value);
}

/**
 * Store raw API response in database
 */
async function storeRawResponse(symbol, dataType, rawPayload) {
  const sym = symbol.toUpperCase();
  const client = await pool.connect();
  try {
    await client.query(
      `INSERT INTO raw_api_data (symbol, data_type, source, raw_payload, fetched_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (symbol, data_type) DO UPDATE SET
         raw_payload = EXCLUDED.raw_payload,
         fetched_at = EXCLUDED.fetched_at`,
      [sym, dataType, SOURCE, JSON.stringify(rawPayload)]
    );
  } finally {
    client.release();
  }
}

/**
 * Stage 1: Fetch historical from API, store raw
 */
async function fetchAndStoreHistorical(symbol, days = 365) {
  if (!yahooFinance?.historical) throw new Error('yahoo-finance2 historical not available');
  const sym = symbol.toUpperCase();
  const end = new Date();
  const start = new Date();
  start.setDate(start.getDate() - days);

  const data = await yahooFinance.historical(sym, { period1: start, period2: end });
  const payload = Array.isArray(data) ? data : (data ? [data] : []);
  await storeRawResponse(sym, 'historical', payload);
  return { symbol: sym, records: payload.length };
}

/**
 * Stage 2: Parse raw historical from DB → stock_historical
 */
async function parseRawHistorical(symbol) {
  const sym = symbol.toUpperCase();
  const client = await pool.connect();
  try {
    const res = await client.query(
      'SELECT raw_payload FROM raw_api_data WHERE symbol = $1 AND data_type = $2',
      [sym, 'historical']
    );
    if (!res.rows[0]) return { symbol: sym, records: 0 };

    const rows = parseJsonField(res.rows[0].raw_payload);
    if (!Array.isArray(rows) || rows.length === 0) return { symbol: sym, records: 0 };

    let count = 0;
    for (const row of rows) {
      const d = row.date;
      const dateStr = d instanceof Date ? d.toISOString().split('T')[0] : String(d).substring(0, 10);
      await client.query(
        `INSERT INTO stock_historical (symbol, trade_date, open_price, high_price, low_price, close_price, volume)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (symbol, trade_date) DO UPDATE SET
           open_price = EXCLUDED.open_price, high_price = EXCLUDED.high_price,
           low_price = EXCLUDED.low_price, close_price = EXCLUDED.close_price,
           volume = EXCLUDED.volume`,
        [sym, dateStr, row.open, row.high, row.low, row.close, row.volume || 0]
      );
      count++;
    }
    await client.query(
      `INSERT INTO data_ingestion_log (symbol, data_type, records_updated, last_ingested_at)
       VALUES ($1, 'historical', $2, NOW())
       ON CONFLICT (symbol, data_type) DO UPDATE SET records_updated = $2, last_ingested_at = NOW()`,
      [sym, count]
    );
    return { symbol: sym, records: count };
  } finally {
    client.release();
  }
}

/**
 * Stage 1: Fetch quoteSummary from API, store raw
 */
async function fetchAndStoreQuoteSummary(symbol) {
  if (!yahooFinance?.quoteSummary) throw new Error('yahoo-finance2 quoteSummary not available');
  const sym = symbol.toUpperCase();
  const mods = ['summaryProfile', 'summaryDetail', 'financialData', 'defaultKeyStatistics', 'assetProfile'];
  const summary = await yahooFinance.quoteSummary(sym, { modules: mods });
  await storeRawResponse(sym, 'quoteSummary', summary);
  return { symbol: sym, records: 1 };
}

/**
 * Stage 2: Parse raw quoteSummary from DB → stock_fundamentals, stock_sector
 */
async function parseRawQuoteSummary(symbol) {
  const sym = symbol.toUpperCase();
  const client = await pool.connect();
  try {
    const res = await client.query(
      'SELECT raw_payload FROM raw_api_data WHERE symbol = $1 AND data_type = $2',
      [sym, 'quoteSummary']
    );
    if (!res.rows[0]) return { symbol: sym, records: 0 };

    const summary = parseJsonField(res.rows[0].raw_payload);
    const prof = summary.summaryProfile || summary.assetProfile || {};
    const detail = summary.summaryDetail || {};
    const fin = summary.financialData || {};
    const stats = summary.defaultKeyStatistics || {};

    await client.query(
      `INSERT INTO stock_fundamentals (
        symbol, company_name, market_cap, trailing_pe, forward_pe, eps, revenue,
        profit_margin, operating_margin, dividend_yield, beta,
        fifty_two_week_high, fifty_two_week_low, shares_outstanding,
        book_value, price_to_book, current_price, long_business_summary, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, NOW())
      ON CONFLICT (symbol) DO UPDATE SET
        company_name = COALESCE(EXCLUDED.company_name, stock_fundamentals.company_name),
        market_cap = COALESCE(EXCLUDED.market_cap, stock_fundamentals.market_cap),
        trailing_pe = COALESCE(EXCLUDED.trailing_pe, stock_fundamentals.trailing_pe),
        forward_pe = COALESCE(EXCLUDED.forward_pe, stock_fundamentals.forward_pe),
        eps = COALESCE(EXCLUDED.eps, stock_fundamentals.eps),
        revenue = COALESCE(EXCLUDED.revenue, stock_fundamentals.revenue),
        profit_margin = COALESCE(EXCLUDED.profit_margin, stock_fundamentals.profit_margin),
        operating_margin = COALESCE(EXCLUDED.operating_margin, stock_fundamentals.operating_margin),
        dividend_yield = COALESCE(EXCLUDED.dividend_yield, stock_fundamentals.dividend_yield),
        beta = COALESCE(EXCLUDED.beta, stock_fundamentals.beta),
        fifty_two_week_high = COALESCE(EXCLUDED.fifty_two_week_high, stock_fundamentals.fifty_two_week_high),
        fifty_two_week_low = COALESCE(EXCLUDED.fifty_two_week_low, stock_fundamentals.fifty_two_week_low),
        shares_outstanding = COALESCE(EXCLUDED.shares_outstanding, stock_fundamentals.shares_outstanding),
        book_value = COALESCE(EXCLUDED.book_value, stock_fundamentals.book_value),
        price_to_book = COALESCE(EXCLUDED.price_to_book, stock_fundamentals.price_to_book),
        current_price = COALESCE(EXCLUDED.current_price, stock_fundamentals.current_price),
        long_business_summary = COALESCE(EXCLUDED.long_business_summary, stock_fundamentals.long_business_summary),
        updated_at = NOW()`,
      [
        sym,
        prof.shortName || prof.longName || sym,
        detail.marketCap ?? stats.enterpriseValue,
        detail.trailingPE,
        detail.forwardPE,
        stats.trailingEps ?? (detail.trailingPE && detail.regularMarketPrice ? detail.regularMarketPrice / detail.trailingPE : null),
        fin.totalRevenue,
        fin.profitMargins,
        fin.operatingMargins,
        detail.dividendYield ? detail.dividendYield * 100 : null,
        stats.beta,
        detail.fiftyTwoWeekHigh,
        detail.fiftyTwoWeekLow,
        stats.sharesOutstanding,
        stats.bookValue,
        stats.priceToBook,
        detail.regularMarketPrice,
        prof.longBusinessSummary
      ]
    );

    await client.query(
      `INSERT INTO stock_sector (symbol, sector, industry, website, employees, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       ON CONFLICT (symbol) DO UPDATE SET
         sector = COALESCE(EXCLUDED.sector, stock_sector.sector),
         industry = COALESCE(EXCLUDED.industry, stock_sector.industry),
         website = COALESCE(EXCLUDED.website, stock_sector.website),
         employees = COALESCE(EXCLUDED.employees, stock_sector.employees),
         updated_at = NOW()`,
      [sym, prof.sector || prof.sectorDisp, prof.industry || prof.industryDisp, prof.website, prof.fullTimeEmployees]
    );

    await client.query(
      `INSERT INTO data_ingestion_log (symbol, data_type, records_updated, last_ingested_at)
       VALUES ($1, 'fundamentals', 1, NOW())
       ON CONFLICT (symbol, data_type) DO UPDATE SET records_updated = 1, last_ingested_at = NOW()`,
      [sym]
    );
    return { symbol: sym, records: 1 };
  } finally {
    client.release();
  }
}

/**
 * Stage 1: Fetch recommendationsBySymbol from API, store raw
 */
async function fetchAndStoreRecommendations(symbol) {
  if (!yahooFinance?.recommendationsBySymbol) return { symbol: symbol.toUpperCase(), records: 0 };
  const sym = symbol.toUpperCase();
  let result;
  try {
    result = await yahooFinance.recommendationsBySymbol(sym);
  } catch (e) {
    console.warn('recommendationsBySymbol failed:', e.message);
    return { symbol: sym, records: 0 };
  }
  await storeRawResponse(sym, 'recommendationsBySymbol', result);
  const recs = result?.recommendedSymbols || [];
  return { symbol: sym, records: recs.length };
}

/**
 * Stage 2: Parse raw recommendationsBySymbol from DB → stock_competitors
 */
async function parseRawRecommendations(symbol, limit = 10) {
  const sym = symbol.toUpperCase();
  const client = await pool.connect();
  try {
    const res = await client.query(
      'SELECT raw_payload FROM raw_api_data WHERE symbol = $1 AND data_type = $2',
      [sym, 'recommendationsBySymbol']
    );
    if (!res.rows[0]) return { symbol: sym, records: 0 };

    const result = parseJsonField(res.rows[0].raw_payload);
    const recs = result?.recommendedSymbols || (Array.isArray(result) ? result : []);
    const slice = recs.slice(0, limit);

    await client.query('DELETE FROM stock_competitors WHERE symbol = $1', [sym]);
    let count = 0;
    for (let i = 0; i < slice.length; i++) {
      const r = slice[i];
      const compSym = (typeof r === 'string' ? r : (r.symbol || '')).toUpperCase();
      if (!compSym || compSym === sym) continue;
      const name = r.shortName || r.longName || compSym;
      await client.query(
        `INSERT INTO stock_competitors (symbol, competitor_symbol, competitor_name, display_order)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (symbol, competitor_symbol) DO UPDATE SET competitor_name = $3, display_order = $4`,
        [sym, compSym, name, i]
      );
      count++;
    }
    await client.query(
      `INSERT INTO data_ingestion_log (symbol, data_type, records_updated, last_ingested_at)
       VALUES ($1, 'competitors', $2, NOW())
       ON CONFLICT (symbol, data_type) DO UPDATE SET records_updated = $2, last_ingested_at = NOW()`,
      [sym, count]
    );
    return { symbol: sym, records: count };
  } finally {
    client.release();
  }
}

/**
 * Full ingest: Fetch from API → Store raw → Parse into structured tables
 */
async function ingestAll(symbol) {
  const sym = symbol.toUpperCase();
  const results = { symbol: sym, historical: 0, fundamentals: 0, competitors: 0 };

  // Stage 1: Fetch and store raw
  await fetchAndStoreHistorical(sym).catch(e => { console.error('Fetch historical:', e); });
  await fetchAndStoreQuoteSummary(sym).catch(e => { console.error('Fetch quoteSummary:', e); });
  await fetchAndStoreRecommendations(sym).catch(e => { console.error('Fetch recommendations:', e); });

  // Stage 2: Parse raw and populate structured tables
  const [hist, fund, comp] = await Promise.all([
    parseRawHistorical(sym).catch(e => { console.error('Parse historical:', e); return { records: 0 }; }),
    parseRawQuoteSummary(sym).catch(e => { console.error('Parse quoteSummary:', e); return { records: 0 }; }),
    parseRawRecommendations(sym).catch(e => { console.error('Parse recommendations:', e); return { records: 0 }; })
  ]);

  results.historical = hist.records;
  results.fundamentals = fund.records;
  results.competitors = comp.records;

  return results;
}

/**
 * Re-parse only: Read raw from DB and re-populate structured tables (no API call)
 */
async function reparseFromRaw(symbol) {
  const sym = symbol.toUpperCase();
  const [hist, fund, comp] = await Promise.all([
    parseRawHistorical(sym).catch(e => { console.error('Parse historical:', e); return { records: 0 }; }),
    parseRawQuoteSummary(sym).catch(e => { console.error('Parse quoteSummary:', e); return { records: 0 }; }),
    parseRawRecommendations(sym).catch(e => { console.error('Parse recommendations:', e); return { records: 0 }; })
  ]);
  return {
    symbol: sym,
    historical: hist.records,
    fundamentals: fund.records,
    competitors: comp.records
  };
}

module.exports = {
  ingestAll,
  reparseFromRaw,
  fetchAndStoreHistorical,
  fetchAndStoreQuoteSummary,
  fetchAndStoreRecommendations,
  parseRawHistorical,
  parseRawQuoteSummary,
  parseRawRecommendations,
  storeRawResponse
};
