# DocChat

Upload documents and ask questions about them. Every answer cites the document, version and
page it came from.

| Folder | What it is | Details |
|---|---|---|
| [`frontend/`](frontend/) | Next.js 16 app (React 19, Tailwind v4, TanStack Query) | [frontend/README.md](frontend/README.md) · [design doc](frontend/docs/frontend-design.md) |
| [`backend/`](backend/) | Express 5 API on Postgres | [backend/README.md](backend/README.md) |

## Status

| Feature | State |
|---|---|
| Sign up, log in, log out, sessions | **Real.** Express API with users and sessions stored in Postgres |
| Redirect to login when signed out | **Real.** `frontend/src/proxy.ts` plus the client's 401 handling |
| Documents, upload, versions, processing | **Mock.** Runs in the browser (`frontend/src/api/localStore.ts`), nothing is uploaded |
| Chat and cited answers | **Mock.** Canned sample answers, no real search or LLM yet |

The mock keeps its data in the browser tab's `sessionStorage` and clears it on every login,
signup and logout. It has the same function signatures as the planned API client, so wiring
the real backend means replacing that one file.

## Quick start

Requires Node 26 (pinned in [`.nvmrc`](.nvmrc)), pnpm and a local Postgres 13+.

```bash
nvm use

# 1. Backend: http://localhost:4000
cd backend
pnpm install
cp .env.example .env     # set DATABASE_URL to your local Postgres
createdb docchat
pnpm migrate
pnpm dev

# 2. Frontend, in a second terminal: http://localhost:3000
cd frontend
pnpm install
pnpm dev
```

Open http://localhost:3000/signup and create an account.

The browser only ever talks to the frontend: Next.js forwards `/api/*` to the backend
(`API_ORIGIN`, default `http://localhost:4000`), so the session cookie stays first-party.

Never commit `backend/.env`; it is gitignored.

## Next steps

1. Documents API: tables, upload endpoint and file storage, with per-user access checks.
2. Ingestion: text extraction, chunking and embeddings (for example pgvector).
3. Chat API: chats and messages, with a streamed answer grounded in retrieved chunks.
4. Replace `frontend/src/api/localStore.ts` with calls to those endpoints.
