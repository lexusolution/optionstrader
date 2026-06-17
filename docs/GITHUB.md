# GitHub — Repository Setup & Workflow

How to connect, commit, and push the Stock Options project to GitHub without leaking secrets.

**Remote:** `https://github.com/lexusolution/optionstrader`  
**Status:** `origin` is configured; initial commit not yet pushed.

---

## What this repo contains

| Area | Path | Deploy target |
|------|------|---------------|
| **Node.js app** (this repo) | `server.js`, `services/`, `public/`, `scripts/` | MochHost `/nodejsoptions-backend` |
| **Database schemas** | `database/` | phpMyAdmin → `lexusolu_trading1` |
| **Documentation** | `docs/`, `ARCHITECTURE.md`, `README.md` | — |
| **Python app** | *Not in this repo* | MochHost `/pythonoptions-backend` (managed on server) |

---

## First-time setup

### 1. Clone (new machine)

```bash
git clone https://github.com/lexusolution/optionstrader.git
cd optionstrader
npm install
cp config.env.example .env
# Edit .env with local credentials
```

### 2. Initialize (if starting from local folder)

Already done in this workspace:

```bash
git init
git branch -M main
git remote add origin https://github.com/lexusolution/optionstrader.git
```

Verify:

```bash
git remote -v
```

---

## Daily workflow

```bash
# 1. See what changed
git status
git diff

# 2. Stage files (review list — no secrets!)
git add .

# 3. Commit
git commit -m "Describe why you changed something"

# 4. Push
git push origin main
```

Use meaningful commit messages focused on **why**, not just what changed.

---

## What to commit

| Safe to commit | Examples |
|----------------|----------|
| Application code | `server.js`, `services/`, `public/` |
| SQL schemas | `database/setup_mysql.sql`, `database/mysql/*.sql` |
| Config templates | `config.env.example` |
| Documentation | `docs/`, `README.md`, `ARCHITECTURE.md` |
| Package manifests | `package.json`, `package-lock.json` |
| Deploy tooling | `deploy.js`, `scripts/uploadFtp.js` |
| Ignore rules | `.gitignore` |

---

## What NOT to commit

| Never commit | Why | Listed in `.gitignore` |
|--------------|-----|------------------------|
| `.env` | Database passwords, encryption keys | Yes |
| `node_modules/` | Rebuilt with `npm install` | Yes |
| `deploy/` | Local FTP bundle | Yes |
| `FTP_PASS` / FTP logs | Credentials and server paths | Yes (`ftp-*.log`, etc.) |
| `*.pem`, `*.key`, `credentials.json` | TLS keys and credential files | Yes |
| `remote-snapshot/` | May contain server secrets | Yes |
| Real MySQL/FTP passwords in docs | Use placeholders only | — |

Before every commit:

```bash
git status
```

Confirm `.env`, `deploy/`, and `node_modules/` do **not** appear under "Changes to be committed".

---

## `.gitignore` summary

The project ignores:

- `node_modules/`, npm/yarn logs
- `.env` and `.env.*` variants
- `deploy/` (local upload bundle)
- `logs/`, `*.log`, `ftp-upload.log`, `ftp-*.log`
- `remote-snapshot/`, `secrets/`, `*.pem`, `*.key`, `credentials.json`
- IDE folders (`.vscode/`, `.idea/`)
- OS files (`.DS_Store`, `Thumbs.db`)

Full list: [`.gitignore`](../.gitignore)

---

## Branching (optional)

For larger changes:

```bash
git checkout -b feature/my-change
# ... work, commit ...
git push -u origin feature/my-change
```

Create a pull request on GitHub: `https://github.com/lexusolution/optionstrader/pulls`

---

## Authentication

GitHub no longer accepts password auth for HTTPS push. Use one of:

1. **Personal Access Token (PAT)** — paste as password when `git push` prompts
2. **SSH** — `git@github.com:lexusolution/optionstrader.git` with SSH key in GitHub settings
3. **GitHub CLI** — `gh auth login`

---

## First push checklist

- [ ] `git status` — no `.env`, `deploy/`, or `node_modules/` staged
- [ ] `config.env.example` uses placeholders only
- [ ] No real passwords in any tracked `.md` file
- [ ] `git add .` and review staged files
- [ ] `git commit -m "Initial commit: Stock Options app and deployment docs"`
- [ ] `git push -u origin main`

---

## Related docs

- [DEPLOYMENT.md](DEPLOYMENT.md) — MochHost deploy workflow
- [MOCHAHOST_INSTALL.md](MOCHAHOST_INSTALL.md) — Server install steps
- [TOOLS_AND_INTEGRATIONS.md](TOOLS_AND_INTEGRATIONS.md) — GitHub Actions, Pages, Wiki ideas
