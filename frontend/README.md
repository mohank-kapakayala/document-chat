# DocChat frontend

Next.js 16 (App Router, Cache Components) + React 19, Tailwind v4, TanStack Query, Radix
and zod. Design notes are in [docs/frontend-design.md](docs/frontend-design.md).

## Run

```bash
nvm use        # Node 26 (see /.nvmrc). Node 18 breaks Vitest.
pnpm install
pnpm dev       # http://localhost:3000
```

Sign-in needs the backend running (see [../backend/README.md](../backend/README.md)).
`/api/*` is forwarded to `API_ORIGIN` (default `http://localhost:4000`) by
[next.config.ts](next.config.ts).

## Real vs mock

- **Real:** sign up, log in, log out and the session check go to the Express API
  ([src/api/auth.ts](src/api/auth.ts)). [src/proxy.ts](src/proxy.ts) sends visitors without
  a session cookie on `/chat/*` and `/documents/*` to `/login?next=…`. It only checks that
  the cookie exists; the backend validates the session on every call.
- **Mock:** documents and chats come from [src/api/localStore.ts](src/api/localStore.ts).
  It makes no network calls, keeps data in `sessionStorage` for the current tab, and clears
  it on login, signup and logout. It contains synthetic sample data only.

Mock behaviours worth trying:

- Upload any PDF, DOCX, TXT or MD file. It moves through queued, reading and indexing to
  ready in about 9 seconds.
- A file whose name contains `scan` fails with an OCR message, so you can try Retry.
- Upload a file with the same name as an existing one. You're asked whether it is a new
  version, and the old version keeps answering until the new one is ready.
- Ask about "weather" or "capital of" to see the honest "not found" answer.
- Delete a document that past answers cited. Their citations change to "Source deleted".

Answers are canned sample text, so they don't depend on what you ask or which documents
are in scope.

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Start the dev server |
| `pnpm build` / `pnpm start` | Production build / serve it |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm lint` | ESLint |
| `pnpm format` / `pnpm format:check` | Prettier write / check on `src/` |
| `pnpm test` / `pnpm test:watch` | Vitest unit tests |

## Layout

```
src/
  app/            routes only: thin page/layout files that render a view
  views/          one component per page (named views/, because src/pages would
                  turn on Next's Pages Router)
  features/       UI grouped by feature: auth, chat, documents
  components/     shared UI: ui/ (Radix-based primitives), layout/, loaders/
  hooks/          TanStack Query and other hooks, one folder per feature
  api/            API client, auth API, and the local mock store
  constants/      routes, API paths, enums, and every UI string in labels/
  types/          zod schemas and TypeScript types
  utils/          pure helpers, with tests next to them
  providers/      app-wide providers (React Query, toasts, 401 handling)
  styles/         globals.css
  proxy.ts        signed-out redirect for app routes
```

## Conventions

- Components are PascalCase files with named exports, and each declares an
  `interface XxxProps`.
- Event handlers are named `handleXxx`. Branching uses early returns or a
  `renderContent()` helper instead of nested ternaries.
- No hard-coded strings or paths in components. UI text lives in
  `constants/labels/*` as `XXX_LABELS` objects (functions for text with values), paths in
  `ROUTES` / `ROUTE_BUILDERS` / `API_ROUTES`, and statuses in `as const` enums.
- Action elements carry a `data-testid`.
- Comments explain why, not what.
- Prettier: single quotes, semicolons, width 100, trailing commas.
