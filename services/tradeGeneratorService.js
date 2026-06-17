/**
 * Trade Generator Service - Generates option trade ideas with profit/loss and risk
 */

const marketDataService = require('./marketDataService');

function round(n, decimals = 2) {
  if (n == null || isNaN(n)) return 0;
  const factor = Math.pow(10, decimals);
  return Math.round(n * factor) / factor;
}

/**
 * Calculate profit/loss and risk for a single-leg option trade
 */
function analyzeTrade(strategyType, opt, currentPrice, expiration) {
  const premium = strategyType.startsWith('BUY_') ? (opt.ask || opt.lastPrice || 0) : (opt.bid || opt.lastPrice || 0);
  const strike = opt.strike || 0;
  const contractCost = premium * 100; // 1 contract = 100 shares
  const iv = opt.impliedVolatility ? round(opt.impliedVolatility * 100, 2) : null;

  let maxProfit, maxLoss, breakeven, riskReward, riskLevel, description;

  switch (strategyType) {
    case 'BUY_CALL':
      maxLoss = contractCost;
      breakeven = strike + premium;
      maxProfit = null; // Unlimited
      riskReward = null;
      riskLevel = premium > currentPrice * 0.05 ? 'HIGH' : premium > currentPrice * 0.02 ? 'MEDIUM' : 'LOW';
      description = `Bullish: Profit if stock rises above $${breakeven.toFixed(2)}`;
      break;

    case 'BUY_PUT':
      maxLoss = contractCost;
      breakeven = strike - premium;
      maxProfit = Math.max(0, (strike - 0.01) * 100 - contractCost); // Max gain if stock goes to 0
      riskReward = maxProfit > 0 ? round(maxProfit / contractCost, 2) : null;
      riskLevel = premium > currentPrice * 0.05 ? 'HIGH' : premium > currentPrice * 0.02 ? 'MEDIUM' : 'LOW';
      description = `Bearish: Profit if stock falls below $${breakeven.toFixed(2)}`;
      break;

    case 'SELL_PUT':
      maxProfit = contractCost; // Premium received
      maxLoss = (strike - 0.01) * 100 - maxProfit; // If assigned at strike
      breakeven = strike - premium;
      riskReward = maxLoss > 0 ? round(maxProfit / maxLoss, 2) : null;
      riskLevel = maxLoss > contractCost * 3 ? 'HIGH' : maxLoss > contractCost * 2 ? 'MEDIUM' : 'LOW';
      description = `Bullish/Neutral: Collect premium, buy stock at $${strike} if assigned`;
      break;

    default:
      return null;
  }

  return {
    strategyType,
    type: strategyType.includes('CALL') ? 'CALL' : 'PUT',
    strike,
    premium: round(premium, 2),
    expiration,
    currentPrice,
    maxProfit: maxProfit != null ? round(maxProfit, 2) : null,
    maxLoss: round(maxLoss, 2),
    breakeven: round(breakeven, 2),
    riskReward,
    riskLevel,
    impliedVolatility: iv,
    contractCost: round(contractCost, 2),
    volume: opt.volume || 0,
    openInterest: opt.openInterest || 0,
    description
  };
}

/**
 * Screen options: prefer liquid (volume/OI), reasonable strikes near spot
 */
function screenOptions(options, currentPrice, type) {
  return options
    .filter(o => (o.volume || 0) + (o.openInterest || 0) > 0)
    .filter(o => {
      const pct = Math.abs(o.strike - currentPrice) / currentPrice;
      return pct < 0.2; // Within 20% of spot
    })
    .sort((a, b) => {
      // Prefer ATM
      const distA = Math.abs(a.strike - currentPrice);
      const distB = Math.abs(b.strike - currentPrice);
      return distA - distB;
    });
}

/**
 * Generate trade ideas for a symbol
 */
async function generateTradeIdeas(symbol, limitPerStrategy = 3) {
  const data = await marketDataService.getOptionsForTrades(symbol);
  const { current_price: currentPrice, symbol: sym, expirations } = data;

  if (!expirations.length) {
    return { symbol: sym, currentPrice, trades: [], timestamp: data.timestamp };
  }

  const trades = [];
  const nearest = expirations[0];

  // 1. Long Call ideas (OTM calls, bullish)
  const otmCalls = (nearest.calls || []).filter(c => c.strike > currentPrice);
  screenOptions(otmCalls, currentPrice, 'call')
    .slice(0, limitPerStrategy)
    .forEach(opt => {
      trades.push({ ...analyzeTrade('BUY_CALL', opt, currentPrice, nearest.expiration), symbol: sym });
    });

  // 2. Long Put ideas (OTM puts, bearish)
  const otmPuts = (nearest.puts || []).filter(p => p.strike < currentPrice);
  screenOptions(otmPuts, currentPrice, 'put')
    .slice(0, limitPerStrategy)
    .forEach(opt => {
      trades.push({ ...analyzeTrade('BUY_PUT', opt, currentPrice, nearest.expiration), symbol: sym });
    });

  // 3. Cash-Secured Put ideas (OTM puts, collect premium)
  screenOptions(otmPuts, currentPrice, 'put')
    .slice(0, limitPerStrategy)
    .forEach(opt => {
      trades.push({ ...analyzeTrade('SELL_PUT', opt, currentPrice, nearest.expiration), symbol: sym });
    });

  // Sort by risk level (LOW first), then by favorable risk/reward
  trades.sort((a, b) => {
    const riskOrder = { LOW: 0, MEDIUM: 1, HIGH: 2 };
    if (riskOrder[a.riskLevel] !== riskOrder[b.riskLevel]) {
      return riskOrder[a.riskLevel] - riskOrder[b.riskLevel];
    }
    const rrA = a.riskReward || 0;
    const rrB = b.riskReward || 0;
    return rrB - rrA;
  });

  return {
    symbol: sym,
    currentPrice,
    trades,
    timestamp: data.timestamp
  };
}

module.exports = {
  generateTradeIdeas,
  analyzeTrade
};
