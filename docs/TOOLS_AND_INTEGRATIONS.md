# Documentation, Mapping & GitHub Integration Tools

Tools you can use to document, visualize, and integrate your Stock Options project.

---

## 📚 Documentation Tools

### 1. **JSDoc** (Code API Documentation)
- **What**: Generates HTML documentation from JavaScript comments
- **Install**: `npm install --save-dev jsdoc`
- **Use**: Add `/** @param {string} symbol */` style comments; run `npx jsdoc server.js services/ -d docs/jsdoc`
- **GitHub**: Commit generated `docs/jsdoc/` folder; GitHub Pages can host it

### 2. **Swagger/OpenAPI** (API Documentation)
- **What**: Interactive API docs with "Try it out" for endpoints
- **Package**: `swagger-jsdoc` + `swagger-ui-express`
- **Result**: `/api-docs` route shows all endpoints, request/response schemas
- **GitHub**: Docs live in your app; can also export OpenAPI JSON to repo

### 3. **Mermaid** (Diagrams in Markdown)
- **What**: Write diagrams as code; renders in GitHub, VS Code, Notion
- **Where**: Use in `README.md`, `ARCHITECTURE.md`, or `.md` files
- **Example**:
  ```mermaid
  graph LR
    A[API] --> B[(raw_api_data)]
    B --> C[(stock_historical)]
    B --> D[(stock_fundamentals)]
  ```
- **GitHub**: Renders automatically in `.md` files

### 4. **dbdiagram.io** (Database Schema)
- **What**: Visual ER diagrams from DBML (Database Markup Language)
- **Export**: Generate DBML from your `setup.sql`; paste into dbdiagram.io
- **Result**: Professional ER diagram; export as PNG/PDF
- **GitHub**: Store DBML file in repo (e.g. `database/schema.dbml`)

---

## 🗺️ Code Mapping & Understanding

### 1. **VS Code / Cursor**
- **CodeLens**: Shows references, implementations
- **Go to Definition** (F12): Jump to where a function is defined
- **Find All References**: Right-click → Find All References
- **Outline view**: File structure in sidebar

### 2. **Sourcegraph** (code search)
- **What**: Search across your repo (and public GitHub)
- **URL**: sourcegraph.com; connect your GitHub repo
- **Use**: "Find usages of getOptions", cross-file search

### 3. **CodeScene** (behavioral analysis)
- **What**: Identifies hotspots, technical debt, collaboration patterns
- **Use**: Connect GitHub; get visual "heat maps" of codebase
- **Cost**: Free for open source; paid for private

---

## 🐙 GitHub Integrations

### 1. **GitHub Wiki**
- Enable in repo Settings → Features → Wiki
- Create pages: `Home`, `API`, `Database`, `Architecture`
- Good for long-form docs that don't belong in code

### 2. **GitHub Projects**
- Kanban boards for tasks (To Do, In Progress, Done)
- Link issues/PRs to project
- Free; built into GitHub

### 3. **GitHub Actions** (CI/CD)
- **What**: Run tests, deploy, lint on every push
- **Example**: `npm test` on PR, deploy to Vercel/Railway on merge
- **File**: `.github/workflows/ci.yml`

### 4. **GitHub Pages**
- Host static docs (JSDoc output, MkDocs, or custom HTML)
- Settings → Pages → Deploy from branch (`docs/` or `gh-pages`)

### 5. **Dependabot**
- Auto-creates PRs when dependencies have security updates
- Settings → Security → Dependabot alerts

---

## 📁 Suggested Repo Layout for Docs

```
StockOptions/
├── README.md                 # Project overview, quick start
├── ARCHITECTURE.md           # System design, data flow (with Mermaid)
├── LEARNING.md              # Learning path, concepts explained
├── docs/
│   ├── TOOLS_AND_INTEGRATIONS.md  # This file
│   ├── API.md               # Endpoint list (or auto-generated)
│   └── jsdoc/               # Generated from JSDoc (optional)
├── database/
│   ├── schema.dbml          # DBML for dbdiagram.io (optional)
│   └── ...
```

---

## 🚀 Quick Start: Add JSDoc + Swagger

1. **JSDoc** (5 min):
   ```bash
   npm install --save-dev jsdoc
   npx jsdoc server.js services/ -d docs/jsdoc -r
   ```
   Add `docs/jsdoc` to `.gitignore` if you don't want to commit generated files, or commit and host on Pages.

2. **Mermaid in README** (2 min):
   Add a code block with `mermaid` language; GitHub renders it.

3. **dbdiagram.io** (10 min):
   - Go to dbdiagram.io
   - Create free account
   - Copy your table definitions; draw schema
   - Export DBML; save as `database/schema.dbml` in repo
