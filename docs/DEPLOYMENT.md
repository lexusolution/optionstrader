# Deployment Overview — MochHost & GitHub

Central index for deploying and maintaining the Stock Options project on **MochHost** and tracking it in **GitHub**.

---

## Documentation map

| Document | Purpose |
|----------|---------|
| **[MOCHAHOST_INSTALL.md](MOCHAHOST_INSTALL.md)** | Master step-by-step install (MySQL → Python → Node → Cron → GitHub) |
| **[ARCHITECTURE_DEPLOYMENT.md](ARCHITECTURE_DEPLOYMENT.md)** | Dual-app layout: folders, URLs, database, routing |
| **[GITHUB.md](GITHUB.md)** | Connect repo, commit, push, `.gitignore`, secrets policy |
| **[../ARCHITECTURE.md](../ARCHITECTURE.md)** | Application architecture (data flow, services) |
| **[../MOCHAHOST.md](../MOCHAHOST.md)** | Short pointer to this folder (legacy root link) |

---

## Hosting summary

| Component | Backend path | Public folder | Public URL | Runtime |
|-----------|--------------|---------------|------------|---------|
| **Python Flask** | `pythonoptions-backend` | `public_html/optionstrader` | `trading.dchomelocator.com/optionstrader` | Passenger Python 3.9 |
| **Node.js Express** | `nodejsoptions-backend` | `public_html/optionstrader2` | `trading.dchomelocator.com/optionstrader2` | Passenger Node 24 |
| **MySQL** (shared) | `localhost:3306` | — | — | `lexusolu_trading1` / `lexusolu_cursor` |

**FTP:** `ftp.dchomelocator.com` → upload Node deploy package to `/nodejsoptions-backend`

---

## Deploy workflow (Node app — this repo)

### 1. Build package

```bash
npm install
npm run deploy
```

Output: `./deploy/` (gitignored)

### 2. Upload

```powershell
$env:FTP_PASS = "your-ftp-password"
npm run upload-ftp
```

See [MOCHAHOST_INSTALL.md — Part C](MOCHAHOST_INSTALL.md#part-c--nodejs-app-this-repo) for full FTP and cPanel steps.

### 3. Configure cPanel

- Startup file: `server.js`
- Run **npm install**
- Set shared MySQL env vars (`DB_TYPE=mysql`, `DB_NAME=lexusolu_trading1`, `DB_USER=lexusolu_cursor`, `DB_HOST=localhost`, `DB_PASSWORD`) plus `CREDENTIALS_ENCRYPTION_KEY`, `PORT`
- **Restart** app

### 4. Database

Import `database/setup_mysql.sql` then `database/mysql/options_chain.sql` in phpMyAdmin.

### 5. Cron

Daily `fetchOptionsCron.js` for AAL — see [MOCHAHOST_INSTALL.md — Part D](MOCHAHOST_INSTALL.md#part-d--cron-jobs-aal-daily-options-fetch).

---

## Environment configuration

Template: `config.env.example` (safe to commit — placeholders only).

| Context | Where secrets live |
|---------|-------------------|
| **Local dev** | `.env` (gitignored) |
| **MochHost Node** | cPanel → Setup Node.js App → Environment variables |
| **MochHost Python** | cPanel → Setup Python App → Environment variables |
| **FTP** | Shell env `FTP_PASS` when running `upload-ftp` — never in repo |

---

## URL conflict reminder

Only **one** runtime can serve `trading.dchomelocator.com/optionstrader`. Today that path is **Python**. To put Node there, reassign the URL in cPanel and stop the Python app for that path. Details: [ARCHITECTURE_DEPLOYMENT.md](ARCHITECTURE_DEPLOYMENT.md).

---

## Verify after deploy

| Test | Node URL example |
|------|------------------|
| Health check | `/health` |
| Options database page | `/options-db` |
| Live Yahoo dashboard | `/dashboard` |
| API options DB | `/api/options-db/AAL` |

---

## Related scripts

| Script | Command | Purpose |
|--------|---------|---------|
| `deploy.js` | `npm run deploy` | Build `deploy/` folder |
| `scripts/uploadFtp.js` | `npm run upload-ftp` | FTP upload to MochHost |
| `scripts/fetchOptionsCron.js` | cron / `npm run fetch-options-aal` | Daily AAL options ingestion |
| `scripts/setupDatabase.js` | `npm run setup-db` | DB setup via Node (alternative to phpMyAdmin) |
