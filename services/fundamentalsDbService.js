/**
 * Fundamentals DB Service - Reads all data from database (no external API calls)
 */

function fundamentalsDbService(pool) {
  return {
    async getHistorical(symbol, days = 365) {
      const result = await pool.query(
        `SELECT trade_date, open_price, high_price, low_price, close_price, volume
         FROM stock_historical
         WHERE symbol = $1
         ORDER BY trade_date ASC
         LIMIT $2`,
        [symbol.toUpperCase(), days]
      );
      return result.rows;
    },

    async getFundamentals(symbol) {
      const result = await pool.query(
        'SELECT * FROM stock_fundamentals WHERE symbol = $1',
        [symbol.toUpperCase()]
      );
      return result.rows[0] || null;
    },

    async getSector(symbol) {
      const result = await pool.query(
        'SELECT * FROM stock_sector WHERE symbol = $1',
        [symbol.toUpperCase()]
      );
      return result.rows[0] || null;
    },

    async getCompetitors(symbol) {
      const result = await pool.query(
        `SELECT competitor_symbol, competitor_name, display_order
         FROM stock_competitors
         WHERE symbol = $1
         ORDER BY display_order ASC`,
        [symbol.toUpperCase()]
      );
      return result.rows;
    },

    async getIngestionStatus(symbol) {
      const result = await pool.query(
        `SELECT data_type, records_updated, last_ingested_at
         FROM data_ingestion_log
         WHERE symbol = $1`,
        [symbol.toUpperCase()]
      );
      return result.rows;
    },

    async getAllForSymbol(symbol) {
      const [historical, fundamentals, sector, competitors, ingestion] = await Promise.all([
        this.getHistorical(symbol),
        this.getFundamentals(symbol),
        this.getSector(symbol),
        this.getCompetitors(symbol),
        this.getIngestionStatus(symbol)
      ]);
      return {
        symbol: symbol.toUpperCase(),
        historical,
        fundamentals,
        sector,
        competitors,
        ingestionStatus: ingestion
      };
    }
  };
}

module.exports = fundamentalsDbService;
