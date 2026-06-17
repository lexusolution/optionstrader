# Stock Options Trading Application

**nodejsoptions-backend** (this repo) — Node.js app for **AAL technical analysis**: charts, market direction, MySQL-backed options-db (daily AAL cron), fundamentals, decision tree.

**public_html/optionstrader** (server only, not in this repo) — Python app for **options scanning**: combinations search and profitability at `/optionstrader`.

## Production (MochHost)

Two apps run on **trading.dchomelocator.com** at **different URL paths**:

| App | URL | Role |
|-----|-----|------|
| **Python** options scanner | [trading.dchomelocator.com/optionstrader/](https://trading.dchomelocator.com/optionstrader/) | Options chains, combinations, profitability search |
| **Node.js** (this repo) | [trading.dchomelocator.com/optionstrader2/](https://trading.dchomelocator.com/optionstrader2/) | AAL technical analysis, charts, market direction, DB-backed options |

| Doc | Purpose |
|-----|---------|
| [docs/MOCHAHOST_INSTALL.md](docs/MOCHAHOST_INSTALL.md) | Master step-by-step install (MySQL, Python, Node, Cron) |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Deploy workflow, FTP, cPanel env vars |
| [docs/ARCHITECTURE_DEPLOYMENT.md](docs/ARCHITECTURE_DEPLOYMENT.md) | Dual-app topology, URL map, diagrams |
| [docs/GITHUB.md](docs/GITHUB.md) | Connect, commit, push — secrets policy |
| [MOCHAHOST.md](MOCHAHOST.md) | Quick reference pointer |
| [ARCHITECTURE.md](ARCHITECTURE.md) | In-app design and data flow |

## Prerequisites

Before running this application, you need to install:

1. **Node.js** (version 16 or higher)
2. **PostgreSQL** (version 12 or higher)
3. **npm** (comes with Node.js)

## Installation Steps

### 1. Install Node.js

1. Go to [https://nodejs.org/](https://nodejs.org/)
2. Download the LTS version for Windows
3. Run the installer and follow the setup wizard
4. Verify installation by opening PowerShell and running:
   ```bash
   node --version
   npm --version
   ```

### 2. Install PostgreSQL

1. Go to [https://www.postgresql.org/download/windows/](https://www.postgresql.org/download/windows/)
2. Download the installer for Windows
3. Run the installer and follow the setup wizard
4. **Important**: Remember the password you set for the `postgres` user
5. Keep the default port (5432)
6. Install pgAdmin if you want a GUI to manage your database

### 3. Set up the Database

Since you already have PostgreSQL installed with a database called `optionstrader`, you can:

1. Open pgAdmin or use psql command line
2. Connect to your existing `optionstrader` database
3. Run the SQL script from `database/setup.sql` to create the necessary tables
4. Alternatively, you can create a new database if you prefer:
   ```sql
   CREATE DATABASE stock_options;
   ```

### 4. Configure Environment Variables

1. Copy `config.env.example` to `.env`
2. Update the database credentials in `.env`:
   ```
   DB_USER=postgres
   DB_HOST=localhost
   DB_NAME=optionstrader
   DB_PASSWORD=your_actual_password
   DB_PORT=5432
   ```

### 5. Install Dependencies

Open PowerShell in the project directory and run:
```bash
npm install
```

### 6. Start the Application

```bash
# Development mode (with auto-restart)
npm run dev

# Production mode
npm start
```

The server will start on `http://localhost:3000`

## MochHost deployment (production)

Both apps run concurrently. Deploy **only the Node app** from this repo to the **backend** folder — not the Python backend or its public folder.

| App | Backend (cPanel root) | Public folder | URL |
|-----|----------------------|---------------|-----|
| **Python** (not this repo) | `pythonoptions-backend` | `public_html/optionstrader` | [/optionstrader/](https://trading.dchomelocator.com/optionstrader/) |
| **Node** (this repo) | `nodejsoptions-backend` | `public_html/optionstrader2` | [/optionstrader2/](https://trading.dchomelocator.com/optionstrader2/) |

Both apps share MySQL: `DB_NAME=lexusolu_trading1`, `DB_USER=lexusolu_cursor`, `DB_HOST=localhost` (see [MOCHAHOST.md](MOCHAHOST.md)).

```bash
npm run deploy          # builds ./deploy
npm run upload-ftp      # FTP to /nodejsoptions-backend (set FTP_PASS first)
```

See [docs/MOCHAHOST_INSTALL.md](docs/MOCHAHOST_INSTALL.md) and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for cPanel setup (`server.js`, shared MySQL env vars, `migrate-options`, AAL cron).

## Documentation & Learning

- **[docs/MOCHAHOST_INSTALL.md](docs/MOCHAHOST_INSTALL.md)** – Master MochHost install guide (MySQL, Python, Node, Cron)
- **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)** – Deploy workflow and environment configuration
- **[docs/GITHUB.md](docs/GITHUB.md)** – GitHub connect, commit, push, `.gitignore`
- **[docs/ARCHITECTURE_DEPLOYMENT.md](docs/ARCHITECTURE_DEPLOYMENT.md)** – Dual-app topology and URL map
- **[LEARNING.md](LEARNING.md)** – Learning path: concepts, project structure, patterns
- **[MOCHAHOST.md](MOCHAHOST.md)** – Quick MochHost reference pointer
- **[docs/TOOLS_AND_INTEGRATIONS.md](docs/TOOLS_AND_INTEGRATIONS.md)** – Documentation tools (JSDoc, Swagger, Mermaid, dbdiagram.io), GitHub integrations
- **[database/schema.dbml](database/schema.dbml)** – Database schema for dbdiagram.io (visual ER diagram)

Code is extensively commented to support learning. Start with `server.js` and follow the flow.

## Features (Node app — nodejsoptions-backend)

- **AAL Options DB** – Daily cron ingest → MySQL; `/options-db` landing page (AAL TA focus)
- **Options Dashboard** – Real-time options data from Yahoo Finance (calls, puts, price)
- **Fundamentals** – Charts and historical data from ingested DB tables
- **Decision Tree** – Interactive Q&A flow for strategy recommendations
- **Trade Ideas / Backtest** – Generated trades and backtesting *(combinations search → Python app)*

## Pages

- **Options DB (landing)** – `http://localhost:3000/options-db` – AAL technical analysis, MySQL-backed options chain
- **Dashboard** – `http://localhost:3000/dashboard` – Live options data for any symbol
- **Fundamentals** – `http://localhost:3000/fundamentals` – Charts, sector, competitors
- **Decision Tree** – `http://localhost:3000/decision-tree` – Strategy recommendation flow
- **Trade Ideas** – `http://localhost:3000/trade-ideas` – Program-generated trades
- **Backtest** – `http://localhost:3000/backtest`

The decision tree guides users through a series of questions about:
- Investment goals (income, growth, hedging, speculation)
- Risk tolerance
- Market outlook
- Time horizon

Based on their answers, it recommends specific options strategies like:
- Covered Calls
- Cash-Secured Puts
- Protective Puts
- Long Calls/Puts
- Spreads and Straddles
- And many more...

## API Endpoints

- `GET /` - Redirects to `/options-db` (AAL TA landing)
- `GET /options-db` - AAL technical analysis — MySQL-backed options chain
- `GET /dashboard` - Live options dashboard (Yahoo Finance)
- `GET /decision-tree` - Interactive decision tree page
- `GET /api/options/:symbol` - Live options chain (calls/puts) from Yahoo Finance
- `GET /api/price/:symbol` - Current stock price
- `GET /api/decision-tree` - Get decision tree structure
- `POST /api/decision-tree` - Save decision tree
- `POST /api/save-decision-tree-results` - Save decision tree session results
- `GET /api/decision-tree-results` - Get decision tree results history

## Documentation (Learn the Codebase)

| File | Purpose |
|------|---------|
| [ARCHITECTURE.md](ARCHITECTURE.md) | System design, data flow, Mermaid diagrams |
| [docs/MOCHAHOST_INSTALL.md](docs/MOCHAHOST_INSTALL.md) | Master MochHost install guide |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Deploy workflow and env configuration |
| [docs/GITHUB.md](docs/GITHUB.md) | GitHub workflow and secrets policy |
| [docs/ARCHITECTURE_DEPLOYMENT.md](docs/ARCHITECTURE_DEPLOYMENT.md) | Production dual-app layout (`/optionstrader` + `/optionstrader2`) |
| [LEARNING.md](LEARNING.md) | Learning path, concepts, how to master the stack |
| [MOCHAHOST.md](MOCHAHOST.md) | Quick MochHost reference |
| [docs/TOOLS_AND_INTEGRATIONS.md](docs/TOOLS_AND_INTEGRATIONS.md) | JSDoc, Swagger, dbdiagram.io, GitHub tools |
| [database/schema.dbml](database/schema.dbml) | DBML for [dbdiagram.io](https://dbdiagram.io) - visual ER diagram |

The codebase has extensive inline comments explaining what each part does and why.

## Project Structure

```
StockOptions/
├── server.js                   # Main server (entry point) - heavily commented
├── package.json                # Node.js dependencies (includes yahoo-finance2)
├── config.env.example          # Environment variables template
├── docs/                       # Documentation
│   ├── MOCHAHOST_INSTALL.md    # Master MochHost install guide
│   ├── DEPLOYMENT.md           # Deploy workflow overview
│   ├── GITHUB.md               # Git workflow and secrets
│   ├── ARCHITECTURE_DEPLOYMENT.md
│   └── TOOLS_AND_INTEGRATIONS.md
├── public/
│   ├── dashboard.html          # Options dashboard (live data from optionstrader)
│   └── decision-tree.html      # Interactive decision tree page
├── services/
│   ├── decisionTreeService.js  # Decision tree CRUD
│   └── marketDataService.js    # Yahoo Finance options & price (from optionstrader)
├── database/
│   └── setup.sql               # Database schema
└── README.md                   # This file
```

## Troubleshooting

### Common Issues

1. **Port already in use**: Change the PORT in your `.env` file
2. **Database connection failed**: 
   - Check if PostgreSQL is running
   - Verify credentials in `.env`
   - Ensure database `stock_options` exists
3. **Module not found**: Run `npm install` again

### PostgreSQL Service

If PostgreSQL isn't running:
1. Open Services (Win + R, type `services.msc`)
2. Find "PostgreSQL" service
3. Right-click and select "Start"

## Next Steps

After successful setup, you can:
1. Add news/earnings data ingestion (as discussed for Oracle APEX integration)
2. Implement user authentication
3. Add batch export of options to CSV (like optionstrader's getoptions.py)
4. Extend decision trees with crypto or additional strategies

## Support

If you encounter issues:
1. Check the console output for error messages
2. Verify all prerequisites are installed
3. Ensure database is running and accessible

