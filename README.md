# DocChat

Chat with your documents. Upload PDFs (or text/Markdown), ask questions, and get answers
generated only from your files, with citations to the document, version and page each
claim came from.

## Quick start

### Option A: Docker (one command)

```bash
ANTHROPIC_API_KEY=<your key> docker compose up --build
# open http://localhost:3000
```

Postgres with pgvector, the API and the web app all start; migrations run on boot.

### Option B: local development

Requires Node 26 (`.nvmrc`), pnpm, and Postgres 13+ **with the pgvector extension**.
To try it without a database, leave `DATABASE_URL` unset and skip `createdb`: the API runs on
in-memory storage, which is lost on restart (see `backend/README.md`).

```bash
nvm use
cp backend/.env.example backend/.env   # set DATABASE_URL and ANTHROPIC_API_KEY
createdb docchat
pnpm install && pnpm setup             # installs both apps, runs migrations
pnpm dev                               # API on :4000, web on :3000
```

Run every check with `pnpm check`. The database isolation tests run when
`TEST_DATABASE_URL` points at a separate, migrated test database:
`TEST_DATABASE_URL=postgres://.../docchat_test pnpm --dir backend test`.

## Architecture

```
Browser ──► Next.js 16 (frontend/) ──/api/* rewrite──► Express 5 (backend/) ──► Postgres + pgvector
                                                              │
                                                              └──► Claude API (answers only)
```

- **Same origin.** The browser only talks to Next.js, which forwards `/api/*` to Express,
  so the httpOnly session cookie stays first-party.
- **Auth.** Email + password (argon2id), server-side sessions in Postgres (only a SHA-256
  of the token is stored), SameSite cookie + Origin check against CSRF, rate-limited login.
  `frontend/src/proxy.ts` redirects signed-out visitors; the backend authorizes every call.
- **Ingestion** (`backend/src/ingestion/`), run by an in-process queue after upload:
  1. **Validate**: extension allow-list (PDF, TXT, MD), magic-byte check, 25 MB limit.
  2. **Extract**: `unpdf` per page, so every chunk keeps its page number.
  3. **Chunk**: ~1,000 characters with 150 overlap, never across pages, cut at
     paragraph/sentence boundaries.
  4. **Embed**: `bge-small-en-v1.5` (384 dimensions) run locally with ONNX. No API key, and
     document text never leaves the server for embedding.
  5. **Store**: chunks + vectors in `chunks`, tagged with `user_id`, `document_id`,
     `version_id` and page.
  Status (`queued → parsing → embedding → ready | failed`) and progress are stored per
  version; the UI polls while anything is processing. Unfinished versions resume on restart.
- **Answering** (`backend/src/chat/`):
  1. **Retrieve**: embed the question, cosine search over *the user's own chunks* of each
     document's *active version* (and the chat's document scope), top 6.
  2. **Gate**: if no chunk reaches the similarity threshold (0.6), reply "not enough
     information" **without calling the model**.
  3. **Generate**: `claude-opus-5-5` with each chunk as a `document` content block and
     Claude's citations feature on. The system prompt forbids outside knowledge and treats
     document text as untrusted data.
  4. **Cite**: citations come from the API's `citations_delta` events (`document_index` →
     retrieved chunk), never from parsing model text. An answer with zero citations is
     replaced by the "not enough information" reply.
  5. **Stream** over SSE (`meta → token* → citations | no_answer → done`). The saved message
     is the source of truth the UI shows after the stream ends.
- **Versions.** Uploading a file with the same name can create a new version. The old
  version keeps answering until the new one is ready; then, in one transaction, the new
  version becomes active and every other version's chunks are deleted, so stale text
  can't be retrieved.
- **Delete.** Removing a document cascades to its versions, chunks and vectors; past
  answers keep the citation marker but lose the quoted text ("Source deleted").

### Schema (`backend/migrations/`)

| Table | Purpose |
|---|---|
| `users`, `sessions` | Accounts and server-side sessions (`001_auth.sql`) |
| `documents` | One per uploaded file; `active_version_id` decides what answers use |
| `document_versions` | Status, progress, failure reason, page count; original bytes until indexed |
| `chunks` | Text, page, `vector(384)` embedding, owner and version ids |
| `chats`, `messages` | Chat history, per-chat document scope, citations as JSON |

## Trade-offs

| Decision | Why | Cost |
|---|---|---|
| Local embeddings (bge-small, ONNX) | No second API key; documents aren't sent out for embedding; testable offline | Lower retrieval quality than large hosted models; CPU time on the API server; ~33 MB model download on first use |
| Transformers.js pinned to v3 | v4's onnxruntime ships no Intel-Mac binary | Upgrade once that's no longer needed |
| Exact vector search (no HNSW index) | Per-user filtering can make an approximate index skip results; exact is correct and fast at this scale | Slows down with very large per-user corpora; add HNSW + iterative scans then |
| In-process ingestion queue | Nothing extra to run | One API instance only; a crash mid-file is retried on restart, not immediately |
| File bytes in Postgres until indexed | Retry works; no object storage to configure | Large uploads use DB space briefly |
| Threshold gate before the model | No cost and no guessing when nothing matches | A fixed threshold can reject borderline questions; tune `RETRIEVAL_MIN_SIMILARITY` |
| Opus at medium effort | Best grounding quality | Higher latency and cost than a smaller model; `ANSWER_MODEL` can change it |

## Known risks and limitations

- **Scanned PDFs** have no text layer and fail with a clear message (no OCR yet).
- **Tables** are extracted as plain text; complex layouts may read out of order.
- **DOCX** isn't supported yet (PDF, TXT, MD only).
- **Follow-up questions** retrieve using only the new question, so "what about page 2?"
  can miss context even though recent turns are sent to the model.
- **Rate limits** are kept in memory; use a shared store with more than one instance.
- **Signup** returns `409 email_taken`, which reveals that an account exists; fixing this
  needs email verification.
- **Prompt injection** in documents is mitigated (content blocks only, a system rule, and
  citations limited to retrieved chunks), not impossible.
- The Docker setup has not been run in the development environment used here (no Docker
  available); the local setup was used for verification.

## Claude Code configuration

- `CLAUDE.md`: project rules (ownership, grounding, secrets, validation, commands).
- `.claude/agents/`: `solution-architect` (plans), `fullstack-engineer` (API + UI),
  `rag-engineer` (pipeline invariants), `security-reviewer` (read-only review).
- `.claude/skills/`: `project-planning`, `fullstack-development`, `rag-pipeline`,
  `code-review`. The project's `code-review` skill takes precedence over Claude Code's
  built-in one of the same name in this repo.

## An AI mistake, and how it was caught

While moving the frontend to real sessions, the AI made the app shell show a full-page
"Checking your session" loader until the session request finished. That looked right in
the browser, but on the server the session is never known, so **every signed-in page was
prerendered as just a spinner**. Next.js 16's dev overlay caught it ("could not validate
that a segment has instant navigation… dropped from rendering").

The fix moved the signed-out redirect to the server (`src/proxy.ts`) and let the shell
always render its page, with only the user footer waiting for the session. That fix then
failed `next build`: the sidebar read `usePathname()` on a dynamic route outside a
`<Suspense>` boundary, which was only reachable now that the shell rendered on the server.
The build error pointed at the line; the sidebar now reads the path inside Suspense with a
fallback that renders the same links unhighlighted.

Lesson applied afterwards: every change is checked with `typecheck`, tests **and**
`next build`, and dev-overlay insights are treated as bugs, not noise.

## More detail

- [backend/README.md](backend/README.md): API reference, auth details.
- [frontend/README.md](frontend/README.md): structure and conventions.
- [frontend/docs/frontend-design.md](frontend/docs/frontend-design.md): UI design notes.
