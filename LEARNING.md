# Learning Path: Master This Codebase

A guided tour of the concepts, patterns, and technologies used so you can understand and extend the system.

---

## Part 1: Core Concepts

### 1. **Node.js & Express**
- **Node.js**: JavaScript runtime outside the browser. Lets you build servers.
- **Express**: Web framework. Handles HTTP requests (GET, POST), routing, middleware.
- **Key idea**: `app.get('/path', handler)` – when a client requests `/path`, run `handler(req, res)`.

### 2. **PostgreSQL & SQL**
- **PostgreSQL**: Relational database. Data lives in tables with rows and columns.
- **SQL**: Language to query and modify data. `SELECT`, `INSERT`, `UPDATE`, `DELETE`.
- **Connection**: We use the `pg` (node-postgres) library. A "pool" keeps connections ready for reuse.

### 3. **REST API**
- **REST**: Pattern for APIs. URLs identify resources; HTTP methods indicate actions.
  - `GET /api/fundamentals/AAPL` → read data
  - `POST /api/ingest/AAPL` → create/trigger action
- **JSON**: Data is usually sent and received as JSON.

### 4. **Async / Await**
- **Why**: Database and network calls take time. We don't block; we "await" results.
- **Pattern**: `async function f() { const x = await someAsyncCall(); return x; }`
- **Error handling**: Use `try/catch` with `async` functions.

---

## Part 2: Project Structure (Where Things Live)

```
StockOptions/
├── server.js           # Entry point. Defines routes, wires services.
├── services/           # Business logic. Each file = one concern.
│   ├── dataIngestionService.js   # API → raw storage → parse
│   ├── marketDataService.js      # Live options/price from Yahoo
│   ├── tradeGeneratorService.js # Trade ideas with P/L
│   ├── fundamentalsDbService.js  # Read fundamentals from DB
│   └── decisionTreeService.js    # Decision tree CRUD
├── database/           # SQL scripts (schema, migrations)
├── public/             # Static HTML/CSS/JS (frontend pages)
├── scripts/            # CLI scripts (migrate, populate)
└── .env                # Secrets (DB password, etc.) – never commit!
```

**Convention**: Routes in `server.js` only orchestrate. Actual logic lives in services.

---

## Part 3: The Ingestion Pipeline (Most Important Pattern)

1. **Fetch** – Call Yahoo Finance API (e.g. `yahooFinance.historical(symbol)`).
2. **Store raw** – Save the full JSON response in `raw_api_data`. No parsing yet.
3. **Parse** – Read from `raw_api_data`, extract fields, insert into structured tables.

**Why raw storage?**
- You keep the exact API response (audit, replay, schema changes).
- Parsing can be fixed and re-run without hitting the API again.

---

## Part 4: Database Tables (What Stores What)

| Table | Purpose |
|-------|---------|
| `raw_api_data` | Full API responses (JSON). Source of truth before parsing. |
| `stock_historical` | OHLCV price history (one row per symbol per date). |
| `stock_fundamentals` | Company metrics (P/E, market cap, revenue, etc.). |
| `stock_sector` | Sector, industry, website, employees. |
| `stock_competitors` | Related/competitor symbols. |
| `decision_trees` | Strategy decision trees. |
| `decision_tree_questions` | Questions in each tree. |
| `decision_tree_options` | Answer options per question. |
| `decision_tree_sessions` | User answers and results. |

---

## Part 5: Key Patterns Used

### Dependency injection
Services receive `pool` (database connection) instead of creating it. Easier to test and configure.

### Error handling
- `try/catch` in async handlers.
- `res.status(500).json({ error: message })` for API errors.

### Environment variables
- Secrets and config in `.env` (e.g. `DB_PASSWORD`).
- Loaded by `require('dotenv').config()`.

---

## Part 6: How to Learn Further

1. **Trace a request**: Pick an endpoint (e.g. `GET /api/fundamentals/AAPL`). Follow it from `server.js` → service → database → response.
2. **Add logging**: `console.log` at each step to see the flow.
3. **Break things**: Comment out a line, see what breaks, then understand why.
4. **Change behavior**: Add a new field to a table, update the parse logic, and the API response.
5. **Read docs**: Express, PostgreSQL, yahoo-finance2 npm docs.

---

## Part 7: External Resources

- **Node.js**: [nodejs.org/docs](https://nodejs.org/docs/)
- **Express**: [expressjs.com](https://expressjs.com/)
- **PostgreSQL**: [postgresql.org/docs](https://www.postgresql.org/docs/)
- **SQL**: [sql-tutorial.com](https://www.sqltutorial.org/)
- **Async JS**: [javascript.info/async-await](https://javascript.info/async-await)
- **REST API**: [restfulapi.net](https://restfulapi.net/)

---

*Use this as a roadmap. When you change or add code, refer back to ARCHITECTURE.md and the in-code comments to see how it fits together.*
