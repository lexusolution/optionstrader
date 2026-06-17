# Stock Options Application – Architecture

Visual guide to how the system is structured and how data flows.

---

## Concurrent dual-app deployment (MochHost)

Two applications run **simultaneously** on `trading.dchomelocator.com`. Each has its own cPanel entry, backend folder at account root, public URL folder under `public_html/`, and Passenger virtualenv. This repo is the **Node.js** app (`nodejsoptions-backend`). The **Python** app (`pythonoptions-backend`) is a separate codebase — documented here, not maintained in this repo.

### Backend vs public folder

| App | Backend (code) | Public (URL routing) | Application URL |
|-----|----------------|----------------------|-----------------|
| **Python** options scanner | `pythonoptions-backend` | `public_html/optionstrader` | [trading.dchomelocator.com/optionstrader/](https://trading.dchomelocator.com/optionstrader/) |
| **Node.js** TA & analytics (this repo) | `nodejsoptions-backend` | `public_html/optionstrader2` | [trading.dchomelocator.com/optionstrader2/](https://trading.dchomelocator.com/optionstrader2/) |

Passenger `.htaccess` in each `public_html` subfolder points to the matching backend folder. Express serves static assets from `nodejsoptions-backend/public/` — no separate copy into `public_html/optionstrader2` is required.

```mermaid
graph TB
    subgraph Browser
        PY_UI["Python UI<br/>/optionstrader"]
        NODE_UI["Node UI<br/>/optionstrader2"]
    end

    subgraph PublicHTML["public_html/"]
        PY_HT["optionstrader/.htaccess"]
        NODE_HT["optionstrader2/.htaccess"]
    end

    subgraph Backends["Account root backends"]
        subgraph PythonApp["pythonoptions-backend (Python 3.9)"]
            PY_PASS[passenger_wsgi.py]
            PY_SCAN[Options Scanner<br/>Combinations / Profitability]
        end

        subgraph NodeApp["nodejsoptions-backend (Node 24)"]
            NODE_EXP[Express server.js]
            CRON[Cron fetchOptionsCron.js]
            OPTDB["/options-db"]
            TA[Charts / Market Direction]
        end
    end

    MYSQL[(MySQL lexusolu_trading1<br/>lexusolu_cursor @ localhost)]

    PY_UI --> PY_HT --> PY_PASS --> PY_SCAN
    NODE_UI --> NODE_HT --> NODE_EXP
    CRON --> MYSQL
    NODE_EXP --> OPTDB
    NODE_EXP --> TA
    OPTDB --> MYSQL
    TA --> MYSQL
    PY_SCAN -.->|"optional"| MYSQL
```

### Shared MySQL

Both apps use the **same** database credentials:

| Variable | Value |
|----------|-------|
| `DB_TYPE` | `mysql` |
| `DB_HOST` | `localhost` |
| `DB_PORT` | `3306` |
| `DB_NAME` | `lexusolu_trading1` |
| `DB_USER` | `lexusolu_cursor` |

Set in cPanel env vars for each app. Password is cPanel-only — never commit.

**Cross-navigation:** Python scanner → `/optionstrader/` · Node charts & DB options → `/optionstrader2/`

### Feature ownership

| Feature | Node (this repo) | Python (server only) |
|---------|------------------|----------------------|
| AAL options MySQL + daily cron | ✅ | ❌ |
| `/options-db` — DB-backed AAL chain | ✅ | ❌ |
| Fundamentals, charts, market direction | ✅ | ❌ |
| Decision tree, backtest, credentials | ✅ | ❌ |
| Combinations / setups search | ❌ | ✅ |
| Profitability analysis | ❌ | ✅ |
| Live options (any symbol) | ✅ | ✅ |

See [docs/ARCHITECTURE_DEPLOYMENT.md](docs/ARCHITECTURE_DEPLOYMENT.md) · [MOCHAHOST.md](MOCHAHOST.md) · [docs/MOCHAHOST_INSTALL.md](docs/MOCHAHOST_INSTALL.md).

---

## High-Level Architecture (local / Node app)

```mermaid
graph TB
    subgraph "Client (Browser)"
        A[Dashboard]
        B[Decision Tree]
        C[Trade Ideas]
        D[Fundamentals]
    end

    subgraph "Express Server (Node.js)"
        E[Routes]
        F[Services]
    end

    subgraph "Data Sources"
        G[Yahoo Finance API]
        H[(PostgreSQL)]
    end

    A --> E
    B --> E
    C --> E
    D --> E
    E --> F
    F --> G
    F --> H
```

---

## Data Flow: Ingestion Pipeline

**External data always goes: API → Raw storage → Parse → Structured tables**

```mermaid
flowchart LR
    subgraph "Stage 1: Fetch"
        A1[Yahoo historical]
        A2[Yahoo quoteSummary]
        A3[Yahoo recommendations]
    end

    subgraph "Raw Storage"
        B[(raw_api_data<br/>FULL JSON)]
    end

    subgraph "Stage 2: Parse"
        C1[parseRawHistorical]
        C2[parseRawQuoteSummary]
        C3[parseRawRecommendations]
    end

    subgraph "Structured Tables"
        D1[(stock_historical)]
        D2[(stock_fundamentals)]
        D2b[(stock_sector)]
        D3[(stock_competitors)]
    end

    A1 --> B
    A2 --> B
    A3 --> B
    B --> C1
    B --> C2
    B --> C3
    C1 --> D1
    C2 --> D2
    C2 --> D2b
    C3 --> D3
```

---

## Database Schema (Simplified)

```mermaid
erDiagram
    raw_api_data ||--o| stock_historical : "parsed from"
    raw_api_data ||--o| stock_fundamentals : "parsed from"
    raw_api_data ||--o| stock_sector : "parsed from"
    raw_api_data ||--o| stock_competitors : "parsed from"

    raw_api_data {
        string symbol PK
        string data_type PK
        jsonb raw_payload
        timestamp fetched_at
    }

    stock_historical {
        string symbol PK
        date trade_date PK
        decimal open_price
        decimal close_price
        bigint volume
    }

    stock_fundamentals {
        string symbol PK
        string company_name
        bigint market_cap
        decimal trailing_pe
    }

    stock_sector {
        string symbol PK
        string sector
        string industry
    }

    stock_competitors {
        string symbol PK
        string competitor_symbol PK
        string competitor_name
    }

    decision_trees ||--o{ decision_tree_questions : has
    decision_tree_questions ||--o{ decision_tree_options : has
    decision_trees ||--o{ decision_tree_results : has
    decision_trees ||--o{ decision_tree_sessions : stores
```

---

## Request Flow: User Loads Fundamentals Page

```mermaid
sequenceDiagram
    participant User
    participant Browser
    participant Express
    participant FundamentalsDB
    participant PostgreSQL

    User->>Browser: Click "Load from DB"
    Browser->>Express: GET /api/fundamentals/AAPL
    Express->>FundamentalsDB: getAllForSymbol('AAPL')
    FundamentalsDB->>PostgreSQL: SELECT from stock_historical, stock_fundamentals, stock_sector, stock_competitors
    PostgreSQL-->>FundamentalsDB: Rows
    FundamentalsDB-->>Express: { historical, fundamentals, sector, competitors }
    Express-->>Browser: JSON response
    Browser-->>User: Render chart, fundamentals, competitors
```

**Important**: The fundamentals page reads ONLY from the database. No direct API calls. Data must be ingested first via `POST /api/ingest/:symbol`.

---

## Service Responsibilities

| Service | Role |
|--------|------|
| `server.js` | HTTP routes, middleware, connects routes to services |
| `dataIngestionService` | Fetch from Yahoo → store raw → parse → populate tables |
| `marketDataService` | Live options/price from Yahoo (for dashboard, trade ideas) |
| `tradeGeneratorService` | Generate option trade ideas with P/L and risk |
| `fundamentalsDbService` | Read from structured tables for fundamentals page |
| `decisionTreeService` | CRUD for decision tree (questions, options, sessions) |

---

## Tech Stack Summary

| Layer | Technology |
|-------|------------|
| Backend | Node.js, Express |
| Database | PostgreSQL (local) / MySQL (MochHost) |
| External API | Yahoo Finance (yahoo-finance2) |
| Frontend | Vanilla HTML/CSS/JS, Chart.js |
| Package manager | npm |
