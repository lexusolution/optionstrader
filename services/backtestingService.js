/**
 * Backtesting Service - Test option strategies against historical price data
 *
 * Uses historical stock prices from Yahoo Finance. Option premiums at entry are ESTIMATED
 * via Black-Scholes (no historical options data available for free). P&L at expiration
 * uses actual closing prices.
 */

const fundamentalsDbService = require('./fundamentalsDbService');
let yahooFinance;

try {
  const yf = require('yahoo-finance2');
  yahooFinance = typeof yf.default === 'function' ? new yf.default() : yf;
} catch (e) {
  yahooFinance = null;
}

const RISK_FREE_RATE = 0.05; // ~5% annual
const DEFAULT_IV = 0.30;     // 30% implied volatility if not known

/**
 * Cumulative normal distribution (approximation)
 */
function cnd(x) {
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741;
  const a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
  const t = 1.0 / (1.0 + p * Math.abs(x));
  const y = 1.0 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-x * x / 2);
  return x >= 0 ? y : 1 - y;
}

/**
 * Black-Scholes option price (European)
 * @param {number} S - Spot price
 * @param {number} K - Strike
 * @param {number} T - Time to expiry in years
 * @param {number} sigma - Volatility (e.g. 0.30)
 * @param {number} r - Risk-free rate
 * @param {string} type - 'call' | 'put'
 */
function blackScholes(S, K, T, sigma, r, type) {
  if (T <= 0) {
    // At expiry: intrinsic value only
    if (type === 'call') return Math.max(0, S - K);
    return Math.max(0, K - S);
  }
  const sqrtT = Math.sqrt(T);
  const d1 = (Math.log(S / K) + (r + sigma * sigma / 2) * T) / (sigma * sqrtT);
  const d2 = d1 - sigma * sqrtT;
  if (type === 'call') {
    return S * cnd(d1) - K * Math.exp(-r * T) * cnd(d2);
  }
  return K * Math.exp(-r * T) * cnd(-d2) - S * cnd(-d1);
}

function round(n, decimals = 2) {
  if (n == null || isNaN(n)) return 0;
  const f = Math.pow(10, decimals);
  return Math.round(n * f) / f;
}

/**
 * Get historical prices - Yahoo first (correct date range), fallback to DB
 */
async function getHistoricalPrices(symbol, days, pool = null) {
  const sym = symbol.toUpperCase();
  let rows = [];

  if (yahooFinance?.chart) {
    try {
      const end = new Date();
      const start = new Date();
      start.setDate(start.getDate() - days);
      const result = await yahooFinance.chart(sym, { period1: start, period2: end, interval: '1d' });
      const quotes = result?.quotes || [];
      rows = quotes.map(row => {
        const close = row.close ?? row.adjclose;
        const date = row.date instanceof Date ? row.date.toISOString().split('T')[0] : (row.date ? String(row.date).substring(0, 10) : null);
        return { trade_date: date, close_price: close, open_price: row.open, high_price: row.high, low_price: row.low, volume: row.volume || 0 };
      }).filter(r => r.trade_date && r.close_price != null && r.close_price > 0).sort((a, b) => a.trade_date.localeCompare(b.trade_date));
    } catch (e) {
      console.warn('Yahoo chart failed:', e.message);
    }
  }

  if (rows.length === 0 && pool) {
    try {
      const db = fundamentalsDbService(pool);
      rows = await db.getHistorical(sym, days);
      rows = rows.sort((a, b) => a.trade_date.localeCompare(b.trade_date));
    } catch (e) {
      console.warn('DB historical failed:', e.message);
    }
  }

  return rows;
}

/**
 * Resolve strike from price and type (atm, otm_call, otm_put)
 */
function resolveStrike(entryPrice, strikeType, strategyType) {
  const step = 2.5; // Typical option strike spacing
  const roundToStrike = (p) => Math.round(p / step) * step || p;
  if (strikeType === 'atm') return roundToStrike(entryPrice);
  if (strikeType === 'otm_call' || (strategyType === 'BUY_CALL' && strikeType === 'otm')) {
    return roundToStrike(entryPrice * 1.02);
  }
  if (strikeType === 'otm_put' || (strategyType === 'BUY_PUT' && strikeType === 'otm') || (strategyType === 'SELL_PUT' && strikeType === 'otm')) {
    return roundToStrike(entryPrice * 0.98);
  }
  return roundToStrike(entryPrice);
}

/**
 * Run backtest: roll through entry dates, simulate option, compute P&L at expiry
 */
async function runBacktest(params) {
  const {
    symbol,
    strategyType = 'BUY_CALL',
    strikeType = 'atm',
    dte = 30,
    daysBack = 365,
    iv = DEFAULT_IV,
    customStrike = null,
    contracts = 1,
    pool = null,
  } = params;

  const numContracts = Math.max(1, parseInt(contracts, 10) || 1);

  const sym = symbol.toUpperCase();
  const prices = await getHistoricalPrices(sym, daysBack + dte + 30, pool);
  if (!prices.length) throw new Error('No historical data for ' + sym);

  const trades = [];
  const dateStrToDate = (s) => new Date(s + 'T12:00:00Z');

  for (let i = 0; i < prices.length; i++) {
    const entryRow = prices[i];
    const entryPrice = Number(entryRow.close_price);
    const entryDate = entryRow.trade_date;

    const expiryDate = new Date(dateStrToDate(entryDate));
    expiryDate.setDate(expiryDate.getDate() + dte);

    const expiryStr = expiryDate.toISOString().split('T')[0];
    const expiryIdx = prices.findIndex(p => p.trade_date >= expiryStr);
    if (expiryIdx < 0) continue;

    const exitRow = prices[expiryIdx];
    const exitPrice = Number(exitRow.close_price);
    const exitDate = exitRow.trade_date;

    const strike = customStrike != null ? Number(customStrike) : resolveStrike(entryPrice, strikeType, strategyType);
    const T = dte / 365;
    const premium = blackScholes(entryPrice, strike, T, iv, RISK_FREE_RATE, strategyType.includes('CALL') ? 'call' : 'put');

    let pnl;
    const intrinsicAtExpiry = strategyType.includes('CALL')
      ? Math.max(0, exitPrice - strike)
      : Math.max(0, strike - exitPrice);

    // P&L per contract: (intrinsic - premium) * 100 shares per contract
    let pnlPerContract;
    switch (strategyType) {
      case 'BUY_CALL':
      case 'BUY_PUT':
        pnlPerContract = (intrinsicAtExpiry - premium) * 100;
        break;
      case 'SELL_PUT':
        pnlPerContract = (premium - intrinsicAtExpiry) * 100;
        break;
      default:
        pnlPerContract = 0;
    }
    pnl = pnlPerContract * numContracts;

    const costOfContract = premium * 100 * numContracts;
    const valueAtExpiry = intrinsicAtExpiry * 100 * numContracts;

    trades.push({
      entryDate,
      exitDate,
      entryPrice: round(entryPrice),
      exitPrice: round(exitPrice),
      strike: round(strike),
      premium: round(premium),
      intrinsicAtExpiry: round(intrinsicAtExpiry),
      contracts: numContracts,
      costOfContract: round(costOfContract),
      valueAtExpiry: round(valueAtExpiry),
      pnlPerContract: round(pnlPerContract),
      pnl: round(pnl),
      type: strategyType,
    });
  }

  const totalPnl = trades.reduce((s, t) => s + t.pnl, 0);
  const wins = trades.filter(t => t.pnl > 0).length;
  const winRate = trades.length ? round((wins / trades.length) * 100, 1) : 0;
  let cumPnl = 0;
  trades.forEach(t => {
    t.runningPnl = round(cumPnl + t.pnl);
    cumPnl += t.pnl;
  });
  const equityCurve = trades.map(t => ({
    date: t.exitDate,
    pnl: t.pnl,
    cumPnl: t.runningPnl,
  }));

  return {
    symbol: sym,
    strategyType,
    dte,
    daysBack,
    contracts: numContracts,
    trades,
    summary: {
      totalTrades: trades.length,
      totalPnl: round(totalPnl),
      winRate,
      avgPnlPerTrade: trades.length ? round(totalPnl / trades.length) : 0,
      profitableTrades: wins,
    },
    equityCurve,
  };
}

module.exports = {
  runBacktest,
  blackScholes,
};
