# Architecture — Deployment Layout (Python vs Node)

How the two apps, URLs, backend folders, public folders, and shared MySQL database fit together on MochHost.

**Application architecture (code):** [ARCHITECTURE.md](../ARCHITECTURE.md)  
**Install steps:** [MOCHAHOST_INSTALL.md](MOCHAHOST_INSTALL.md)

---

## Dual-app overview

```mermaid
graph TB
    subgraph "Internet"
        U[Browser / API clients]
    end

    subgraph "trading.dchomelocator.com"
        subgraph "URL: /optionstrader"
            PY[Python Flask<br/>Passenger 3.9]
        end
        subgraph "URL: /optionstrader2"
            ND[Node.js Express<br/>Passenger Node 24]
        end
    end

    subgraph "public_html/"
        PY_PUB["optionstrader/<br/>.htaccess"]
        ND_PUB["optionstrader2/<br/>.htaccess"]
    end

    subgraph "Account root backends"
        PROOT["pythonoptions-backend"]
        NROOT["nodejsoptions-backend"]
    end

    subgraph "Data"
        MY[(MySQL lexusolu_trading1<br/>lexusolu_cursor @ localhost)]
        YF[Yahoo Finance API]
    end

    U --> PY
    U --> ND
    PY --> PY_PUB --> PROOT
    ND --> ND_PUB --> NROOT
    PROOT --> MY
    NROOT --> MY
    NROOT --> YF
    PROOT --> YF
```

---

## Backend vs public folder

| App | Backend (cPanel app root) | Public folder (URL entry) | Application URL |
|-----|---------------------------|---------------------------|-----------------|
| **Python** | `pythonoptions-backend` | `public_html/optionstrader` | `trading.dchomelocator.com/optionstrader` |
| **Node.js** (this repo) | `nodejsoptions-backend` | `public_html/optionstrader2` | `trading.dchomelocator.com/optionstrader2` |

The **backend** holds application code. The **public** folder holds Passenger `.htaccess` that routes the URL path to the backend. Node static assets are served by Express from `nodejsoptions-backend/public/` — no separate copy into `public_html/optionstrader2` is required.

---

## Runtime comparison

| | Python app | Node.js app (this repo) |
|---|------------|-------------------------|
| **cPanel tool** | Setup Python App | Setup Node.js App |
| **Application root** | `pythonoptions-backend` | `nodejsoptions-backend` |
| **Full backend path** | `/home/lexusolu/pythonoptions-backend` | `/home/lexusolu/nodejsoptions-backend` |
| **Public folder** | `public_html/optionstrader` | `public_html/optionstrader2` |
| **Startup file** | `passenger_wsgi.py` | `server.js` |
| **Virtualenv** | `/home/lexusolu/virtualenv/pythonoptions-backend/3.9/` | `/home/lexusolu/nodevenv/nodejsoptions-backend/24/bin/node` |
| **Current URL** | `trading.dchomelocator.com/optionstrader` | `trading.dchomelocator.com/optionstrader2` |
| **Source in git** | No (server-managed) | Yes |
| **Deploy method** | FTP / cPanel (separate) | `npm run deploy` → FTP to `/nodejsoptions-backend` |

---

## URL routing

cPanel writes Passenger rules into per-path `.htaccess` files under `public_html/`. Reference samples in `ftp-samples/`:

| URL path | Public folder | Sample file | PassengerAppRoot |
|----------|---------------|-------------|------------------|
| `/optionstrader` | `public_html/optionstrader` | `trading.dchomelocator.com_optionstrader_.htaccess` | `pythonoptions-backend` |
| `/optionstrader2` | `public_html/optionstrader2` | `trading.dchomelocator.com_optionstrader2_.htaccess` | `nodejsoptions-backend` |

### URL conflict rule

```
trading.dchomelocator.com/optionstrader  →  ONE runtime only (Python OR Node)
```

Do not run both apps on the same path.

---

## Server folder map

```
/home/lexusolu/
├── pythonoptions-backend/          ← Python backend (Passenger app root)
│   ├── passenger_wsgi.py
│   └── app.py, templates/, ...
│
├── nodejsoptions-backend/         ← Node backend (Passenger app root) — FTP deploy target
│   ├── server.js
│   ├── package.json
│   ├── public/                    ← Express static files
│   ├── services/
│   ├── scripts/
│   └── database/
│
├── public_html/
│   ├── optionstrader/             ← Python URL entry (.htaccess → pythonoptions-backend)
│   └── optionstrader2/            ← Node URL entry (.htaccess → nodejsoptions-backend)
│
├── virtualenv/pythonoptions-backend/3.9/
├── nodevenv/nodejsoptions-backend/24/
└── logs/options-cron.log
```

**Deploy rule:** Upload Node files only to `nodejsoptions-backend`. Never overwrite `pythonoptions-backend` or `public_html/optionstrader` from this repo's FTP script.

---

## Shared MySQL database

Both apps use the **same** database with **identical** env vars.

| Variable | Value |
|----------|-------|
| `DB_TYPE` | `mysql` |
| `DB_HOST` | `localhost` |
| `DB_PORT` | `3306` |
| `DB_NAME` | `lexusolu_trading1` |
| `DB_USER` | `lexusolu_cursor` |
| `DB_PASSWORD` | *(cPanel only — never commit)* |

Set in **Setup Node.js App** and **Setup Python App** → Environment variables.

### Schema ownership

| Tables | Created by | Used by |
|--------|------------|---------|
| Core + decision trees + fundamentals | `setup_mysql.sql` | Node (primary) |
| `options_chain` | `options_chain.sql` | Node cron (`fetchOptionsCron.js`) |
| App-specific Python tables | Python migrations (on server) | Python |

Import order: `setup_mysql.sql` → `options_chain.sql`

---

## Node app request flow (deployed)

```mermaid
sequenceDiagram
    participant Browser
    participant HT as public_html/optionstrader2/.htaccess
    participant Passenger as Passenger Node
    participant Express as server.js
    participant MySQL
    participant Yahoo as Yahoo Finance

    Browser->>HT: GET /optionstrader2/options-db
    HT->>Passenger: Route to nodejsoptions-backend
    Passenger->>Express: Forward to server.js
    Express->>MySQL: SELECT options_chain
    MySQL-->>Express: Rows
    Express-->>Browser: HTML / JSON
```

---

## FTP upload path

| Direction | Path |
|-----------|------|
| Local | `./deploy/` (after `npm run deploy`) |
| Remote | `/nodejsoptions-backend` on `ftp.dchomelocator.com` |

Default in `scripts/uploadFtp.js`: `FTP_REMOTE_DIR=/nodejsoptions-backend`

---

## Feature map by URL (Node app)

Base URL: `https://trading.dchomelocator.com/optionstrader2`

| Path | Description |
|------|-------------|
| `/` | Redirects to `/options-db` |
| `/options-db` | Database-backed options table (AAL from cron) |
| `/dashboard` | Live Yahoo Finance options dashboard |
| `/decision-tree` | Interactive strategy decision tree |
| `/health` | Health check JSON |
| `/api/options-db/:symbol` | Options chain from MySQL |
| `/api/options/:symbol` | Live options from Yahoo |
| `/api/fundamentals/:symbol` | Fundamentals from MySQL |

Python app at `/optionstrader` exposes a smaller route set (e.g. `/api/options/AAPL`) — no `/health` or `/options-db` unless added to Flask.
