# Undertaker — Agent Development Platform

## Overview
Undertaker is an open-source agent development platform for building, testing, orchestrating, and deploying AI agents. Inspired by Paperclip's architecture but oriented toward agent developers rather than AI company management.

## Tech Stack
- **Monorepo:** pnpm workspaces
- **Server:** Express 4 + TypeScript (ESM)
- **Database:** SQLite via better-sqlite3 + Drizzle ORM
- **LLM Provider:** Google Gemini (primary), extensible to others
- **Frontend:** React 19 + Vite 6 + Tailwind CSS 4 + TanStack Query
- **Real-time:** WebSocket (ws) for live run updates
- **Validation:** Zod

## Project Structure
```
undertaker/
  server/           # Express API server
    src/
      db/           # Drizzle schema + SQLite init
      routes/       # Express route handlers
      services/     # Business logic (Gemini, agent executor)
      ws/           # WebSocket server
  ui/               # React SPA
    src/
      api/          # API client
      components/   # Layout + UI components
      hooks/        # Custom hooks (WebSocket)
      pages/        # Page components
      lib/          # Utilities
  packages/
    shared/         # Shared types, schemas, constants
```

## Key Commands
```bash
pnpm install          # Install all dependencies
pnpm dev              # Run server + UI in dev mode
pnpm build            # Build everything for production

# Server runs on :3100, UI dev server on :5173 (proxies to :3100)
```

## Environment Variables
- `GEMINI_API_KEY` — Required for LLM calls
- `DATABASE_URL` — SQLite file path (default: ./data/undertaker.db)
- `PORT` — Server port (default: 3100)

## API Routes
All routes are under `/api/`:
- `/workspaces` — CRUD for workspaces
- `/agents` — CRUD for agents + tool attachments
- `/runs` — Create/list/view agent runs and steps
- `/tools` — CRUD for tool definitions
- `/pipelines` — CRUD for multi-agent pipelines
- `/evals` — CRUD for eval suites + run evals
- `/settings` — Key-value settings store
- `/health` — Health check

## Architecture Notes
- Database auto-initializes tables on first run (no migration step needed for dev)
- Runs execute asynchronously — POST /api/runs returns immediately, results come via WebSocket
- The agent executor calls Gemini, records steps and token usage
- All JSON columns (config, graph, testCases, tokenUsage) are stored as TEXT in SQLite
