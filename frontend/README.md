# DocChat frontend

Next.js 16 (App Router, Cache Components) + Tailwind v4. Design: [docs/frontend-design.md](docs/frontend-design.md).

## Run

```bash
nvm use               # Node 26 (see /.nvmrc)
pnpm install
cp .env.example .env.local
pnpm dev              # http://localhost:3000
```

With `NEXT_PUBLIC_API_MOCKING=enabled` the API is served in the browser by MSW (`mocks/`), so the UI works without the backend. Mock data lives in `sessionStorage` for the current tab only.

Mock behaviours worth trying:
- Upload any PDF/DOCX/TXT/MD. It moves through queued → reading → indexing → ready in about 9 s.
- A file whose name contains `scan` fails with an OCR message, which lets you try Retry.
- Upload a file with the same name. You're asked whether it is a new version, and the old version keeps answering until the new one is ready.
- Ask about "weather" or "capital of" to see the honest "not found" answer.
- Delete a document that past answers cited. Their citations turn into "Source deleted".

Set `NEXT_PUBLIC_API_MOCKING=disabled` and `API_URL` to use the real Express API through the `/api/*` rewrite.

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Start the dev server |
| `pnpm build` | Production build |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm lint` | ESLint |
| `pnpm test` | Vitest unit tests (citation guard, SSE parser, redirect guard) |

## Layout

```
app/            routes only: (auth) login/signup, (app) chat + documents, landing
features/       auth · documents · chat · shell: components + hooks per feature
components/ui/  accessible primitives on Radix (button, field, dialog, menu)
lib/            contracts (zod API schema), api client, SSE stream, upload (XHR)
mocks/          dev-only MSW API that implements the contract
proxy.ts        optimistic auth redirect (never runs on /api, so uploads aren't buffered)
```
