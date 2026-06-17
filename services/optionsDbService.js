/**
 * Options DB Service - Reads options chain data from database (no external API calls)
 */

function optionsDbService(pool) {
  function mapRow(row) {
    return {
      strike: parseFloat(row.strike_price),
      lastPrice: row.last_price != null ? parseFloat(row.last_price) : null,
      bid: row.bid != null ? parseFloat(row.bid) : null,
      ask: row.ask != null ? parseFloat(row.ask) : null,
      volume: row.volume || 0,
      openInterest: row.open_interest || 0,
      impliedVolatility: row.implied_volatility != null ? parseFloat(row.implied_volatility) : null,
      inTheMoney: !!row.in_the_money,
      fetchedAt: row.fetched_at
    };
  }

  return {
    async getChain(symbol, daysAhead = 28) {
      const sym = symbol.toUpperCase();
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() + daysAhead);
      const cutoffStr = cutoff.toISOString().split('T')[0];

      const result = await pool.query(
        `SELECT symbol, expiration_date, strike_price, option_type, last_price, bid, ask,
                volume, open_interest, implied_volatility, in_the_money, underlying_price, fetched_at
         FROM options_chain
         WHERE symbol = $1 AND expiration_date <= $2
         ORDER BY expiration_date ASC, strike_price ASC`,
        [sym, cutoffStr]
      );

      const rows = result.rows;
      if (!rows.length) {
        return {
          symbol: sym,
          underlying_price: null,
          last_fetched: null,
          expirations: [],
          record_count: 0
        };
      }

      const expMap = new Map();
      let underlyingPrice = null;
      let lastFetched = null;

      for (const row of rows) {
        const expKey = String(row.expiration_date).substring(0, 10);
        if (!expMap.has(expKey)) {
          expMap.set(expKey, { expiration: expKey, calls: [], puts: [] });
        }
        const bucket = expMap.get(expKey);
        const opt = mapRow(row);
        if (row.option_type === 'CALL') bucket.calls.push(opt);
        else bucket.puts.push(opt);

        if (row.underlying_price != null) underlyingPrice = parseFloat(row.underlying_price);
        if (!lastFetched || new Date(row.fetched_at) > new Date(lastFetched)) {
          lastFetched = row.fetched_at;
        }
      }

      return {
        symbol: sym,
        underlying_price: underlyingPrice,
        last_fetched: lastFetched,
        expirations: Array.from(expMap.values()),
        record_count: rows.length
      };
    },

    async getIngestionStatus(symbol) {
      const result = await pool.query(
        `SELECT data_type, records_updated, last_ingested_at
         FROM data_ingestion_log
         WHERE symbol = $1 AND data_type = 'options_chain'`,
        [symbol.toUpperCase()]
      );
      return result.rows[0] || null;
    }
  };
}

module.exports = optionsDbService;
