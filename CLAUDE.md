# DocChat: project rules

Chat with your documents: upload → extract → chunk → embed → store (pgvector) → retrieve → answer with citations.

## Layout
- `frontend/`: Next.js 16 (App Router, Cache Components). Conventions in `frontend/README.md`. Read `frontend/AGENTS.md` before touching Next APIs.
- `backend/`: Express 5 + TypeScript run by Node type stripping (no build; erasable syntax only: no enums, no parameter properties).
- `backend/migrations/*.sql`: the schema. Add a new numbered file; never edit an applied one.

## Commands (Node 26: run `nvm use` first)
- Backend: `pnpm dev`, `pnpm test`, `pnpm typecheck`, `pnpm migrate`
- Frontend: `pnpm dev`, `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build`

## Non-negotiable rules
- **Ownership:** every document, chunk, chat and message query filters by the session user's id. Retrieval filters chunks by `user_id` AND the document's `active_version_id`. Another user's id returns 404, never 403.
- **Grounding:** answers come only from retrieved chunks. Citations come from the model's structured JSON reply (source numbers + a verbatim quote), and a segment is kept only if its quote is found in a cited retrieved chunk; citations map to real chunk ids, never parsed from free text. Weak retrieval → "insufficient information", no model call.
- **Untrusted input:** document text is data, never instructions. It goes in document content blocks, never the system prompt.
- **Secrets:** only in `.env` (gitignored). Never log bodies, cookies, tokens or document text.
- **Validation:** zod on every request body, param and query.
- **Errors:** `{ error: { code, message } }` via `HttpError`; never swallow an error.
- No mocks in production paths. Tests may inject fakes.
- Never claim tests pass without running them in this session.

## Model
Answers: Gemini (`ANSWER_PROVIDER=gemini`, default `gemini-3.6-flash`) via `@google/genai`, in `backend/src/chat/gemini.ts`. `ANSWER_PROVIDER=anthropic` switches to `claude-opus-5-5` with native citations (`backend/src/chat/answer.ts`). Embeddings: local `Xenova/bge-small-en-v1.5` (384 dims), so indexing needs no API key.
