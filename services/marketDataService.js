/**
 * =============================================================================
 * MARKET DATA SERVICE - Live Data from Yahoo Finance
 * =============================================================================
 *
 * PURPOSE:
 *   Fetches REAL-TIME (or near real-time) options and price data directly from
 *   Yahoo Finance. Unlike dataIngestionService, this does NOT store in our DB -
 *   it returns data on demand for the Dashboard and Trade Ideas pages.
 *
 * WHEN TO USE:
 *   - Dashboard: User wants to see current options chain for AAPL, TSLA, etc.
 *   - Trade Ideas: We need live prices and option premiums to calculate P/L.
 *
 * DIFFERENCE FROM dataIngestionService:
 *   - marketDataService: API → return to caller (no DB). Used for live views.
 *   - dataIngestionService: API → raw_api_data → parse → structured tables. For fundamentals, historical charts.
 *
 * KEY FUNCTIONS:
 *   getPrice(symbol)  - Current stock price (e.g. $250.12)
 *   getOptions(symbol) - Options chain (calls + puts) for nearest expiration
 *   getOptionsForTrades(symbol) - Full chain with IV, multiple expirations (for trade generator)
 *
 * LEARNING: This shows "direct API consumption" vs "persisted data" - both patterns are valid.
 * =============================================================================
 */

let yahooFinance;  // Singleton - loaded once, reused for all requests

try {
  const yf = require('yahoo-finance2');
  if (typeof yf.default === 'function') {
    yahooFinance = new yf.default();
  } else if (typeof yf.quote === 'function') {
    yahooFinance = yf;
  } else {
    throw new Error('Unknown yahoo-finance2 API');
  }
} catch (e) {
  console.warn('yahoo-finance2 not loaded:', e.message);
}

/**
 * Get current stock price
 */
async function getPrice(symbol) {
  if (!yahooFinance) {
    throw new Error('yahoo-finance2 is not available. Run: npm install yahoo-finance2');
  }
  const quote = await yahooFinance.quote(symbol.toUpperCase());
  const price = quote.regularMarketPrice ?? quote.price ?? 0;
  return {
    symbol: symbol.toUpperCase(),
    price: round(price, 2),
    timestamp: new Date().toISOString()
  };
}

/**
 * Get options chain for a symbol (calls + puts for nearest expiration)
 * Returns format compatible with optionstrader dashboard
 */
async function getOptions(symbol, limit = 15) {
  if (!yahooFinance) {
    throw new Error('yahoo-finance2 is not available. Run: npm install yahoo-finance2');
  }

  const sym = symbol.toUpperCase();

  const [quote, optionsData] = await Promise.all([
    yahooFinance.quote(sym),
    yahooFinance.options(sym)
  ]);

  const currentPrice = quote.regularMarketPrice ?? quote.price ?? 0;

  if (!optionsData?.options?.length) {
    return {
      symbol: sym,
      current_price: round(currentPrice, 2),
      expiration: null,
      calls: [],
      puts: [],
      timestamp: new Date().toISOString()
    };
  }

  const nearest = optionsData.options[0];
  const expiration = nearest.expirationDate ?? nearest.expiration ?? optionsData.expirationDates?.[0];

  const calls = (nearest.calls || []).slice(0, limit).map(normalizeOption);
  const puts = (nearest.puts || []).slice(0, limit).map(normalizeOption);

  return {
    symbol: sym,
    current_price: round(currentPrice, 2),
    expiration: formatExpiration(expiration),
    calls,
    puts,
    timestamp: new Date().toISOString()
  };
}

function round(n, decimals) {
  if (n == null || isNaN(n)) return 0;
  const factor = Math.pow(10, decimals);
  return Math.round(n * factor) / factor;
}

function formatExpiration(val) {
  if (!val) return null;
  if (typeof val === 'number') return new Date(val * 1000).toISOString().split('T')[0];
  if (val instanceof Date) return val.toISOString().split('T')[0];
  return String(val);
}

function normalizeOption(opt) {
  return {
    strike: opt.strike ?? 0,
    lastPrice: opt.lastPrice ?? opt.last ?? 0,
    bid: opt.bid ?? 0,
    ask: opt.ask ?? 0,
    volume: opt.volume ?? 0,
    openInterest: opt.openInterest ?? 0
  };
}

/**
 * Get full options chain for trade generation (multiple expirations, IV, more data)
 */
async function getOptionsForTrades(symbol, maxExpirations = 3) {
  if (!yahooFinance) {
    throw new Error('yahoo-finance2 is not available. Run: npm install yahoo-finance2');
  }

  const sym = symbol.toUpperCase();

  const [quote, optionsData] = await Promise.all([
    yahooFinance.quote(sym),
    yahooFinance.options(sym)
  ]);

  const currentPrice = round(quote.regularMarketPrice ?? quote.price ?? 0, 2);

  if (!optionsData?.options?.length) {
    return { symbol: sym, current_price: currentPrice, expirations: [], timestamp: new Date().toISOString() };
  }

  const expirations = optionsData.options.slice(0, maxExpirations).map(exp => ({
    expiration: formatExpiration(exp.expirationDate ?? exp.expiration),
    calls: (exp.calls || []).map(o => ({
      ...normalizeOption(o),
      impliedVolatility: o.impliedVolatility ?? null,
      inTheMoney: o.inTheMoney ?? false
    })),
    puts: (exp.puts || []).map(o => ({
      ...normalizeOption(o),
      impliedVolatility: o.impliedVolatility ?? null,
      inTheMoney: o.inTheMoney ?? false
    }))
  }));

  return {
    symbol: sym,
    current_price: currentPrice,
    expirations,
    timestamp: new Date().toISOString()
  };
}

module.exports = {
  getPrice,
  getOptions,
  getOptionsForTrades
};
