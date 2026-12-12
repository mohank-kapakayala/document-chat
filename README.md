# DocChat

Chat with your documents. Upload PDFs (or text/Markdown), ask questions, and get answers
generated only from your files, with citations to the document, version and page each
claim came from.

## Quick start

### Option A: Docker (one command)

```bash
GEMINI_API_KEY=<your key> docker compose up --build
# open http://localhost:3000
```

Postgres with pgvector, the API and the web app all start; migrations run on boot.

### Option B: local development

Requires Node 26 (`.nvmrc`), pnpm, and Postgres 13+ **with the pgvector extension**.
To try it without a database, leave `DATABASE_URL` unset and skip `createdb`: the API runs on
in-memory storage, saved to a local file between dev restarts (see `backend/README.md`).

```bash
nvm use
cp backend/.env.example backend/.env   # set GEMINI_API_KEY (and DATABASE_URL, or leave it unset for in-memory)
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
  2. **Gate**: if no chunk reaches the similarity threshold (0.45), reply "not enough
     information" **without calling the model**.
  3. **Generate**: Gemini (`gemini-3.6-flash` by default) gets each chunk as a numbered
     source block in the user turn, never in the system instruction. The system
     instruction forbids outside knowledge and treats document text as untrusted data.
  4. **Cite and verify**: Gemini has no native document citations, so it must reply in a
     fixed JSON schema: segments, each with source numbers and a **verbatim quote**. The
     server keeps a segment only if its quote is found in a chunk it cites, and cites only
     those chunks. Unverified segments are dropped; if nothing verified remains, the reply
     is "not enough information". Citations are never parsed from free text.
     (`ANSWER_PROVIDER=anthropic` switches to Claude with its native citations feature.)
  5. **Send** over SSE (`meta → token → citations | no_answer → done`). The Gemini answer
     arrives whole, after verification, not token by token. The saved message is the
     source of truth the UI shows after the stream ends.
- **Versions.** Uploading a file with the same name can create a new version. The old
  version keeps answering until the new one is ready; then, in one transaction, the new
  version becomes active and every other version's chunks are deleted, so stale text
  can't be retrieved.
- **Delete.** Removing a document cascades to its versions, chunks and vectors. Past
  answers that cited it are replaced by "This answer was removed because a document it
  used was deleted.", and their citations lose the quoted text ("Source deleted"). The
  user's own questions stay.
- **Outdated answers.** When a chat is loaded, citations to a version that has since been
  replaced are labelled "replaced by a newer version".
- **Documents that address the AI.** Indexing flags text aimed at an AI ("ignore previous
  instructions", "note to the AI: …") with a local pattern check (no model call). The
  document shows a warning; the text is never obeyed, because documents only ever reach
  the model as data.
- **Highlighted support.** The Sources panel highlights the exact quote the server verified
  for each citation.
- **Failures.** Deterministic failures (scanned, damaged, too long) don't offer Retry; only
  unexpected ones do.
- **Delete account.** Requires the password and removes the user and everything they own
  (one cascading delete in Postgres).

### Schema (`backend/migrations/`)

| Table | Purpose |
|---|---|
| `users`, `sessions` | Accounts and server-side sessions (`001_auth.sql`) |
| `documents` | One per uploaded file; `active_version_id` decides what answers use |
| `document_versions` | Status, progress, failure reason, page count, AI-instruction flag (`003`); original bytes until indexed |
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
| Threshold gate before the model | No cost and no guessing when nothing matches | A fixed threshold can reject vague questions, and the margin is thin: 0.45 was picked from a small sample (off-topic 0.29–0.444; short on-topic questions down to 0.47). Off-topic questions that slip through cost a model call but still end as "not enough information" via the quote check. Tune `RETRIEVAL_MIN_SIMILARITY` on real documents |
| Gemini with quote verification | Works with a Gemini key; every shown segment is checked against a retrieved chunk | Not streamed token by token (the whole answer is verified first); a paraphrase that drifts from its quote can still pass, since only the quote is checked; correct segments with a misquoted source are dropped |

## What I chose not to build (and why)

- **Document summaries and suggested questions.** Both need a model call per upload, and
  on a shared free-tier quota that competes with users' questions. A summary is also an
  answer without a question, so it would need the same quote verification as answers.
  Removed from the API and UI rather than shipped empty.
- **Table structure.** Tables are extracted as text in reading order; rebuilding rows and
  columns from PDF positions is a project of its own. No table count is shown rather
  than a wrong one.
- **OCR and DOCX.** Scanned PDFs fail with a clear, non-retryable message.
- **Question rewriting for follow-ups.** It costs a model call per question; recent turns
  are sent to the model, but retrieval uses the new question only.
- **Email verification and password reset.** Needed before real use; out of scope for a
  first version.

## Known risks and limitations

- **Scanned PDFs** have no text layer and fail with a clear message (no OCR yet).
- **Tables** are extracted as plain text; complex layouts may read out of order.
- **DOCX** isn't supported yet (PDF, TXT, MD only).
- **Follow-up questions** retrieve using only the new question, so "what about page 2?"
  can miss context even though recent turns are sent to the model.
- **Rate limits** are kept in memory; use a shared store with more than one instance.
- **The answer model's quota is shared by every user.** On Gemini's free tier, a burst of
  questions from a few users exhausts the key's limit and everyone sees "usage limit
  reached". Short waits are retried once; longer ones fail with that message. A paid
  key (or per-user quotas in the app) is needed before real use.
- **Signup** returns `409 email_taken`, which reveals that an account exists; fixing this
  needs email verification.
- **Prompt injection** in documents is mitigated (document text only as data, a system
  rule, quotes verified against retrieved chunks) and flagged with a heuristic warning,
  not impossible. The flag can miss new phrasings; it is a warning, not the defense.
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
