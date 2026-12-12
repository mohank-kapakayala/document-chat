# DocChat API (Express)

Express 5 + TypeScript, run directly by Node's built-in type stripping (no build step).
Node **24.7+** is required (argon2 comes from `node:crypto`); the repo pins 26 in `/.nvmrc`.

## Setup

```bash
nvm use                       # from the repo root
cd backend
pnpm install
cp .env.example .env          # then set DATABASE_URL with your local Postgres credentials
createdb docchat              # or create it however you prefer
pnpm migrate                  # users, sessions, documents, versions, chunks, chats (needs pgvector)
pnpm dev                      # http://localhost:4000
```

**No database yet?** Leave `DATABASE_URL` unset and skip `createdb`/`pnpm migrate`. The API
then keeps users, sessions, documents, chunks and chats in memory (indexing and answers work
the same) and logs a warning at startup. In development the store is saved to
`backend/.data/memory-store.json` (gitignored, owner-only) every few seconds and on
shutdown, and loaded on startup, so `pnpm dev` restarts keep your account and documents.
Delete that file to start fresh, or set `MEMORY_SNAPSHOT_FILE=` (empty) to keep nothing.
Production refuses to start without `DATABASE_URL`.

Run the frontend (`cd frontend && pnpm dev`) and open http://localhost:3000. Next rewrites
`/api/*` to this server (`API_ORIGIN`, default `http://localhost:4000`), so the browser only
ever talks to one origin.

## Auth API

| Method | Path | Body | Success |
|--------|------|------|---------|
| POST | `/api/auth/signup` | `{ name, email, password }` (password 10–128 chars) | `201` user, sets session cookie |
| POST | `/api/auth/login` | `{ email, password }` | `200` user, sets session cookie |
| POST | `/api/auth/logout` | – | `204`, session deleted, cookie cleared |
| GET  | `/api/auth/me` | – | `200` user, or `401 unauthenticated` |
| DELETE | `/api/auth/account` | `{ password }` | `204`: the user and everything they own (documents, versions, chunks, chats) deleted; cookie cleared. `403 invalid_password` otherwise |
| GET  | `/api/health` | – | `200 { ok: true }` |

## Documents and chat API (all require a session)

| Method | Path | Body | Success |
|--------|------|------|---------|
| GET | `/api/documents` | – | `200` the user's documents with versions and status |
| GET | `/api/documents/:id` | – | `200` one document, `404` if missing or not yours |
| POST | `/api/documents` | multipart `file` (+ `documentId` to add a version) | `201` document; indexing starts |
| POST | `/api/documents/:id/retry` | – | `200` re-queues a failed latest version |
| DELETE | `/api/documents/:id` | – | `204` deletes versions, chunks and vectors |
| GET/POST | `/api/chats` | `{ scopeDocumentIds }` on POST | chat list / new chat |
| GET/PATCH/DELETE | `/api/chats/:id` | `{ scopeDocumentIds }` on PATCH | one chat with messages |
| POST | `/api/chats/:id/messages` | `{ content }` | `text/event-stream`: `meta → token* → citations \| no_answer → done` (or `error`) |

Limits: 25 MB per file (`UPLOAD_MAX_MB`), PDF/TXT/MD, 30 uploads per hour and 20 questions
per minute per user, 1,000 pages or 3,000 chunks per document.

Errors are always `{ "error": { "code", "message", "fields"? } }`.

## How authentication works

- **Passwords:** argon2id (m=19456 KiB, t=2, p=1, the OWASP minimum), PHC-encoded. Login runs a
  hash check even for unknown emails and returns one vague error, so it doesn't reveal which
  accounts exist.
- **Sessions:** a random 256-bit token in an `httpOnly; SameSite=Lax` cookie (`__Host-sid` with
  `Secure` in production). The database stores only its SHA-256 hash. Sessions expire after
  `SESSION_TTL_DAYS`, are deleted on logout and replaced on every login.
- **CSRF:** SameSite=Lax, and state-changing requests are rejected when `Sec-Fetch-Site` is
  `cross-site` or `Origin` is not in `ALLOWED_ORIGINS`.
- **Abuse:** rate limits on login (10 per 15 min per IP) and signup (10 per hour per IP), a
  16 KB JSON body limit, and helmet headers.
- **Logging:** method, path, status and duration only. No bodies, cookies or query strings.

## Tests

```bash
pnpm test        # node:test + supertest against an in-memory repository
pnpm typecheck
```

## Known limitations / next steps

- Signup reports `409 email_taken`, which tells someone that an account exists. Closing this
  needs email verification.
- Rate limits are kept in process memory. Use a shared store (e.g. Redis) when running more
  than one instance.
- Ingestion runs in-process, one file at a time, and PDF parsing runs on the main thread:
  a very large PDF delays other requests while it parses. Move extraction to a worker
  thread or a separate job runner before real traffic.
