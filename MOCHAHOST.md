# MochHost Deployment

> **This file is a short pointer.** Full documentation lives in [`docs/`](docs/).

| Document | Description |
|----------|-------------|
| **[docs/MOCHAHOST_INSTALL.md](docs/MOCHAHOST_INSTALL.md)** | Master step-by-step install (MySQL, Python, Node, Cron, GitHub) |
| **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)** | Deploy workflow, env config, verification |
| **[docs/ARCHITECTURE_DEPLOYMENT.md](docs/ARCHITECTURE_DEPLOYMENT.md)** | Dual-app diagram, folders, URLs, database |
| **[docs/GITHUB.md](docs/GITHUB.md)** | Git connect, commit, push, secrets policy |

## Backend vs public folder

Each app has a **backend folder** (account root — where code lives) and a **public folder** (under `public_html/` — where Passenger routes the URL).

| App | Backend folder (cPanel app root) | Public folder (URL entry) | URL |
|-----|----------------------------------|----------------------------|-----|
| **Python** | `pythonoptions-backend` | `public_html/optionstrader` | `trading.dchomelocator.com/optionstrader` |
| **Node.js** (this repo) | `nodejsoptions-backend` | `public_html/optionstrader2` | `trading.dchomelocator.com/optionstrader2` |

Full server paths: `/home/lexusolu/pythonoptions-backend`, `/home/lexusolu/nodejsoptions-backend`, `/home/lexusolu/public_html/optionstrader`, `/home/lexusolu/public_html/optionstrader2`.

**Passenger routing:** cPanel writes `.htaccess` in each public folder. Requests to the URL path are forwarded to the backend folder (see `ftp-samples/trading.dchomelocator.com_optionstrader2_.htaccess`).

**Static files:** Node serves HTML/CSS/JS from `public/` inside `nodejsoptions-backend` via Express — no copy to `public_html/optionstrader2` required. The public folder only needs the Passenger `.htaccess`.

## Shared MySQL (both apps)

| Variable | Value |
|----------|-------|
| `DB_TYPE` | `mysql` |
| `DB_HOST` | `localhost` |
| `DB_PORT` | `3306` |
| `DB_NAME` | `lexusolu_trading1` |
| `DB_USER` | `lexusolu_cursor` |
| `DB_PASSWORD` | *(cPanel only — never commit)* |

Set the same `DB_*` vars in **Setup Node.js App** and **Setup Python App**.

## cPanel checklist

| Setting | Python | Node.js |
|---------|--------|---------|
| **Tool** | Setup Python App | Setup Node.js App |
| **Application root** | `pythonoptions-backend` | `nodejsoptions-backend` |
| **Application URL** | `trading.dchomelocator.com/optionstrader` | `trading.dchomelocator.com/optionstrader2` |
| **Startup file** | `passenger_wsgi.py` | `server.js` |
| **Runtime** | Python 3.9 | Node 24 |

## Deploy (Node only)

**FTP:** `ftp.dchomelocator.com` → `/nodejsoptions-backend` (do **not** upload to `pythonoptions-backend` or `public_html/optionstrader`).

```bash
npm run deploy
npm run upload-ftp    # set FTP_PASS in shell first
```

**URL conflict:** Only one runtime can own `/optionstrader`. See [docs/ARCHITECTURE_DEPLOYMENT.md](docs/ARCHITECTURE_DEPLOYMENT.md).
