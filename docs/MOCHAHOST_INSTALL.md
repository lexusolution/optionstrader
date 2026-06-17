# MochHost Install Guide — Stock Options (Python + Node + MySQL)

Step-by-step installation for **trading.dchomelocator.com** on MochHost (cPanel). This repo contains the **Node.js** app; the **Python** app is managed separately on the server.

**Related docs:** [DEPLOYMENT.md](DEPLOYMENT.md) · [ARCHITECTURE_DEPLOYMENT.md](ARCHITECTURE_DEPLOYMENT.md) · [GITHUB.md](GITHUB.md)

---

## Architecture summary

Each app has a **backend folder** (account root — application code) and a **public folder** (under `public_html/` — URL routing via Passenger `.htaccess`).

| App | Backend folder | Public folder | URL |
|-----|----------------|---------------|-----|
| **Python** | `pythonoptions-backend` | `public_html/optionstrader` | `trading.dchomelocator.com/optionstrader` |
| **Node.js** (this repo) | `nodejsoptions-backend` | `public_html/optionstrader2` | `trading.dchomelocator.com/optionstrader2` |

**Shared MySQL:** Both apps use `lexusolu_trading1` / `lexusolu_cursor` @ `localhost:3306`.

---

## Prerequisites

1. **MochHost hosting plan** with cPanel access for `dchomelocator.com`
2. **cPanel login** — File Manager, Setup Python App, Setup Node.js App, phpMyAdmin, Cron Jobs
3. **FTP** — host `ftp.dchomelocator.com`, user `cursor@dchomelocator.com` (password in cPanel only)
4. **Local dev machine** — Node.js 18+ and npm (for building the deploy package)
5. **Git** (optional) — for cloning this repo; see [GITHUB.md](GITHUB.md)

### URL conflict — read first

**Only one runtime can own `trading.dchomelocator.com/optionstrader`.**

| Goal | Action |
|------|--------|
| Node at `/optionstrader` | Stop/remove the Python app for that URL in **Setup Python App**, then point the Node app to the same Application URL |
| Keep Python at `/optionstrader` | Deploy Node to `/optionstrader2` and leave Python unchanged *(current setup)* |
| Both apps | Use **different URL paths** — they cannot share `/optionstrader` |

See [ARCHITECTURE_DEPLOYMENT.md](ARCHITECTURE_DEPLOYMENT.md) for the dual-app diagram.

---

## Part A — Shared MySQL database setup

Both **Node** and **Python** connect to the same database. Set identical `DB_*` environment variables in each cPanel app.

### A.1 — Database credentials (cPanel)

| Item | Value |
|------|-------|
| **Database name** | `lexusolu_trading1` |
| **Database user** | `lexusolu_cursor` |
| **Host (on server)** | `localhost` |
| **Port** | `3306` |
| **Host (remote tools)** | `65.181.111.125` |
| **DB_TYPE** (app env) | `mysql` |

Password is set in cPanel → **MySQL Databases** — never commit it to git.

### A.2 — Shared environment variables (both apps)

Set these in **Setup Node.js App** and **Setup Python App** → **Environment variables**:

| Variable | Value | Notes |
|----------|-------|-------|
| `DB_TYPE` | `mysql` | Required for both apps |
| `DB_HOST` | `localhost` | On-server only |
| `DB_PORT` | `3306` | |
| `DB_NAME` | `lexusolu_trading1` | Same database |
| `DB_USER` | `lexusolu_cursor` | Same user |
| `DB_PASSWORD` | *(your MySQL password)* | cPanel only — never commit |

**Node-only** additional vars (see Part C):

| Variable | Notes |
|----------|-------|
| `PORT` | Assigned by cPanel — do not hard-code |
| `CREDENTIALS_ENCRYPTION_KEY` | 64-char hex — generate locally |

### A.3 — Create database (if not already done)

1. cPanel → **MySQL Databases**
2. Create database `lexusolu_trading1` (or use existing)
3. Create user `lexusolu_cursor` and assign **ALL PRIVILEGES** on `lexusolu_trading1`
4. Note the password for cPanel env vars (Node and Python apps)

### A.4 — Import schema (phpMyAdmin)

**Recommended order:**

| Step | File | Purpose |
|------|------|---------|
| 1 | `database/setup_mysql.sql` | Core tables (users, stocks, options, decision trees, fundamentals, credentials vault) |
| 2 | `database/mysql/options_chain.sql` | `options_chain` table for daily AAL cron ingestion |

**Steps:**

1. cPanel → **phpMyAdmin**
2. Select database **`lexusolu_trading1`**
3. **Import** → choose `database/setup_mysql.sql` → **Go**
4. **Import** → choose `database/mysql/options_chain.sql` → **Go**

**Alternative — Node.js migrations (after Part C env vars are set):**

In cPanel → **Setup Node.js App** → **Run JS Script**:

| Script | npm alias |
|--------|-----------|
| `setup-db` | `node scripts/setupDatabase.js` |
| `migrate-fundamentals` | `node scripts/runFundamentalsMigration.js` |
| `migrate-credentials` | `node scripts/runCredentialsMigration.js` |
| `migrate-options` | `node scripts/runOptionsMigration.js` |

---

## Part B — Python app

The Python Flask app serves **`trading.dchomelocator.com/optionstrader`**. This repo does **not** deploy Python code — document settings here for coexistence with Node.

### B.1 — Backend vs public folder

| Role | Path | Full server path |
|------|------|------------------|
| **Backend** (cPanel app root) | `pythonoptions-backend` | `/home/lexusolu/pythonoptions-backend` |
| **Public** (URL routing) | `public_html/optionstrader` | `/home/lexusolu/public_html/optionstrader` |

Passenger `.htaccess` in `public_html/optionstrader` routes `/optionstrader` requests to the backend folder.

Reference sample: `ftp-samples/trading.dchomelocator.com_optionstrader_.htaccess`

```
PassengerAppRoot "/home/lexusolu/pythonoptions-backend"
PassengerBaseURI "/optionstrader"
```

### B.2 — cPanel Python app settings

| Setting | Value |
|---------|-------|
| **Application root** | `pythonoptions-backend` |
| **Full server path** | `/home/lexusolu/pythonoptions-backend` |
| **Application URL** | `trading.dchomelocator.com/optionstrader` |
| **Startup file** | `passenger_wsgi.py` |
| **Python version** | 3.9 |
| **Virtualenv** | `/home/lexusolu/virtualenv/pythonoptions-backend/3.9/` |
| **Passenger Python binary** | `/home/lexusolu/virtualenv/pythonoptions-backend/3.9/bin/python` |

### B.3 — Python environment variables

Use the shared MySQL vars from **Part A.2**. Set in cPanel → **Setup Python App** → **Environment variables**.

### B.4 — Do not overwrite

| Path | Notes |
|------|-------|
| `/pythonoptions-backend` | **Python backend** — do not upload Node files here |
| `/public_html/optionstrader` | **Python public URL** — managed by cPanel; do not overwrite when deploying Node |

### B.5 — Verify Python app

1. Visit `https://trading.dchomelocator.com/optionstrader/`
2. Test API: `https://trading.dchomelocator.com/optionstrader/api/options/AAPL`

---

## Part C — Node.js app (this repo)

This repo deploys to **`/home/lexusolu/nodejsoptions-backend`** (backend folder at account root). The URL is served via **`public_html/optionstrader2`**.

### C.1 — Backend vs public folder

| Role | Path | Full server path |
|------|------|------------------|
| **Backend** (cPanel app root, FTP target) | `nodejsoptions-backend` | `/home/lexusolu/nodejsoptions-backend` |
| **Public** (URL routing) | `public_html/optionstrader2` | `/home/lexusolu/public_html/optionstrader2` |

**How they relate:**

1. cPanel **Setup Node.js App** uses `nodejsoptions-backend` as Application root and `trading.dchomelocator.com/optionstrader2` as Application URL.
2. cPanel writes `.htaccess` into `public_html/optionstrader2` with `PassengerAppRoot` pointing to `nodejsoptions-backend`.
3. Express in `server.js` serves static HTML/CSS/JS from `public/` inside the backend folder — **no copy to `public_html/optionstrader2` is required** for normal operation.
4. If you ever need assets directly under `public_html/optionstrader2` (e.g. large media), either symlink from backend `public/` or copy on deploy — the default Express static path is preferred.

Reference sample: `ftp-samples/trading.dchomelocator.com_optionstrader2_.htaccess`

```
PassengerAppRoot "/home/lexusolu/nodejsoptions-backend"
PassengerBaseURI "/optionstrader2"
PassengerStartupFile server.js   ← change from default app.js in cPanel
```

### C.2 — Build deploy package (local PC)

```bash
npm install
node deploy.js
```

Creates `deploy/` with app files. **Do not upload `node_modules`** — cPanel runs `npm install` on the server.

### C.3 — Upload via FTP

| Item | Value |
|------|-------|
| **FTP host** | `ftp.dchomelocator.com` |
| **FTP user** | `cursor@dchomelocator.com` |
| **Remote directory** | `/nodejsoptions-backend` |

**PowerShell:**

```powershell
# Set password in shell only — never commit
$env:FTP_PASS = "your-ftp-password"
node scripts/uploadFtp.js
# Or explicitly: $env:FTP_REMOTE_DIR = "/nodejsoptions-backend"
```

**Or** cPanel → **File Manager** → `nodejsoptions-backend` → Upload contents of `./deploy`.

**Do NOT upload to:** `pythonoptions-backend`, `public_html/optionstrader`, or overwrite Python files.

**Expected layout after upload:**

```
nodejsoptions-backend/
├── server.js
├── package.json
├── package-lock.json
├── config.env.example
├── lib/
├── public/          ← Express serves static files from here
├── services/
├── scripts/
└── database/
    ├── setup_mysql.sql
    └── mysql/
```

### C.4 — cPanel Node.js app settings

| Setting | Value |
|---------|-------|
| **Application root** | `nodejsoptions-backend` |
| **Full server path** | `/home/lexusolu/nodejsoptions-backend` |
| **Application URL** | `trading.dchomelocator.com/optionstrader2` |
| **Startup file** | `server.js` *(change from default `app.js`)* |
| **Node version** | 24 |
| **Node binary** | `/home/lexusolu/nodevenv/nodejsoptions-backend/24/bin/node` |

### C.5 — Post-upload cPanel steps

1. **Setup Node.js App** → edit app with root `nodejsoptions-backend`
2. Set **Application startup file** to **`server.js`**
3. Click **Run npm install**
4. Add shared MySQL env vars (Part A.2) plus Node-only vars below
5. Click **Restart**

**Node-only environment variables:**

| Variable | Notes |
|----------|-------|
| `PORT` | From cPanel app screen — do not hard-code |
| `CREDENTIALS_ENCRYPTION_KEY` | 64-char hex — generate locally |

Generate encryption key locally:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copy `config.env.example` to `.env` for **local dev only** (`.env` is gitignored).

### C.6 — Verify Node app

| Check | URL |
|-------|-----|
| Health | `https://trading.dchomelocator.com/optionstrader2/health` |
| Options DB (landing) | `https://trading.dchomelocator.com/optionstrader2/options-db` |
| Live dashboard | `https://trading.dchomelocator.com/optionstrader2/dashboard` |
| Decision tree | `https://trading.dchomelocator.com/optionstrader2/decision-tree` |

---

## Part D — Cron jobs (AAL daily options fetch)

The Node app ingests **AAL** options chain data (expirations within the next 28 days) into the `options_chain` table via `scripts/fetchOptionsCron.js`.

### D.1 — Prerequisites

- Part A schema import complete (`options_chain` table exists)
- Part C complete (Node app env vars set, `npm install` run)

### D.2 — cPanel Cron Job (recommended)

cPanel → **Advanced** → **Cron Jobs** → add a daily job (e.g. 6:00 AM server time):

```bash
cd /home/lexusolu/nodejsoptions-backend && /home/lexusolu/nodevenv/nodejsoptions-backend/24/bin/node scripts/fetchOptionsCron.js >> /home/lexusolu/logs/options-cron.log 2>&1
```

Replace `24` with your Node.js version folder from **Setup Node.js App**.

| Variable | Default | Purpose |
|----------|---------|---------|
| `OPTIONS_SYMBOL` | `AAL` | Stock symbol to fetch |
| `OPTIONS_DAYS_AHEAD` | `28` | Include expirations within this many days |

### D.3 — Alternative (npm script)

```bash
cd /home/lexusolu/nodejsoptions-backend && npm run fetch-options-aal
```

### D.4 — View ingested data

- Page: `/options-db`
- API: `GET /api/options-db/AAL` or `GET /api/options-db?symbol=AAL`

---

## Part E — GitHub setup (local repo → remote)

Remote is configured: `https://github.com/lexusolution/optionstrader`

See [GITHUB.md](GITHUB.md) for full workflow.

**Do not commit** `.env`, `deploy/`, `node_modules/`, or FTP logs — all are in `.gitignore`.

---

## Troubleshooting

| Problem | Likely cause | Fix |
|---------|--------------|-----|
| **503 / blank page** | App not started or crash on boot | Restart Node app; check cPanel error log |
| **Database connection error** | Wrong `DB_*` env vars | Verify same vars in both Node and Python cPanel apps |
| **Python and Node conflict** | Both apps on `/optionstrader` | Only one cPanel app per URL path — see URL conflict table |
| **FTP 550 on path** | Wrong remote directory | Node → `/nodejsoptions-backend`; never upload Node to Python paths |
| **npm install fails** | Missing `package.json` or Node version | Re-upload deploy package; try Node 18 or 20 if 24 fails |
| **Node shows "It works!"** | Wrong startup file | Change from `app.js` to `server.js` in Setup Node.js App |
| **Python `/optionstrader` HTTP 500** | Broken WSGI stub, missing `app.py`, or empty venv | Run `node scripts/fixPythonBackend.js`, then **Run Pip Install** + **Restart** in Setup Python App — see below |
| **Python app broken after Node deploy** | Files uploaded to Python folder | Deploy Node only to `nodejsoptions-backend` |
| **Cron produces no data** | Missing `options_chain` table or env vars | Import `options_chain.sql`; verify DB env vars visible to cron |
| **Static files 404** | Looking in public_html instead of backend | Express serves from `nodejsoptions-backend/public/` |

### Python `/optionstrader` returns HTTP 500

**Symptoms:** All routes (`/`, `/api/options/AAPL`, `/health`) return generic 500. `/health` 404 is normal on Python (Node-only route).

**Diagnosis (from `pythonoptions-backend/stderr.log`):**

1. `RecursionError` in `passenger_wsgi.py` line 8 — cPanel stub loads itself: `imp.load_source('wsgi', 'passenger_wsgi.py')`.
2. After fixing WSGI: `ModuleNotFoundError: No module named 'flask'` — virtualenv at `/home/lexusolu/virtualenv/pythonoptions-backend/3.9/` has no packages installed.
3. Live app root `/pythonoptions-backend` was missing `app.py` and `templates/` (working copy remains at `/public_html/optionstrader/`).

**Fix (restore Flask on `/optionstrader`):**

```powershell
$env:FTP_PASS = "your-ftp-password"
node scripts/fixPythonBackend.js
```

Then in cPanel → **Setup Python App** → `pythonoptions-backend`:

1. **Run Pip Install** — use `requirements.txt` in app root, or enter: `flask yfinance pandas requests numpy`
2. **Restart**

**Test after fix:**

- `https://trading.dchomelocator.com/optionstrader/` — dashboard HTML
- `https://trading.dchomelocator.com/optionstrader/api/options/AAPL` — JSON options data

**Alternative — switch URL to Node:** Stop Python app on `/optionstrader`, point Node app `nodejsoptions-backend` to that URL with startup `server.js`. See [ARCHITECTURE_DEPLOYMENT.md](ARCHITECTURE_DEPLOYMENT.md).

---

## Quick checklist (cPanel)

- [ ] MySQL database `lexusolu_trading1` exists with user `lexusolu_cursor`
- [ ] Shared `DB_*` env vars set in **both** Node and Python cPanel apps
- [ ] `setup_mysql.sql` + `options_chain.sql` imported in phpMyAdmin
- [ ] `node deploy.js` run locally
- [ ] Files uploaded to **`/nodejsoptions-backend`** only (not Python paths)
- [ ] Node.js app root = `nodejsoptions-backend`, startup = `server.js`
- [ ] Python app root = `pythonoptions-backend` (unchanged)
- [ ] `public_html/optionstrader2` has Passenger `.htaccess` (cPanel-managed)
- [ ] `npm install` + env vars + restart (Node)
- [ ] Daily cron configured for `fetchOptionsCron.js` (AAL)
- [ ] App URLs tested (`/health`, `/options-db`)
- [ ] GitHub: `.env` and secrets not staged (see [GITHUB.md](GITHUB.md))
