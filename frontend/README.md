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

## Data

Everything comes from the Express API: sign-in ([src/api/auth.ts](src/api/auth.ts)),
documents with upload progress over XHR ([src/api/documents.ts](src/api/documents.ts)),
and chats with the answer streamed over SSE ([src/api/chats.ts](src/api/chats.ts),
parsed and validated in [src/utils/sse.ts](src/utils/sse.ts)). Every response is checked
against the zod schemas in `src/types`.

[src/proxy.ts](src/proxy.ts) sends visitors without a session cookie on `/chat/*` and
`/documents/*` to `/login?next=…`. It only checks that the cookie exists; the backend
validates the session on every call.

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
  api/            fetch client and the auth, documents and chats APIs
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
