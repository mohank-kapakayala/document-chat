# Frontend Design: Chat With Your Documents

Status: proposed · Scope: `frontend/` (Next.js 16.5, React 19, Tailwind v4, `cacheComponents: true`)

## 1. Design principles

Every frontend decision traces back to one of the six user requirements in the brief.

| # | Principle | Requirement it serves |
|---|-----------|-----------------------|
| P1 | **Trust is the product.** Every answer shows its sources. "Not found" is a normal outcome, not an error. The UI never shows a confidence number we can't back up. | "Wrong answer is worse than no answer" |
| P2 | **The browser never holds credentials or another user's data.** Sessions use an httpOnly cookie. Nothing goes in localStorage. On logout, every client cache is wiped. | "My documents are private" |
| P3 | **Show the version.** Every citation names the document *and version*. Superseded versions are visibly marked as superseded. | "Newer version… not the old one" |
| P4 | **Ingestion is a process, not a spinner.** Show each stage, keep progress across reloads, and explain failures in words the user can act on. | "Long PDFs full of tables" |
| P5 | **Document content and model output are untrusted input.** Render it safely; it can never run code or lead to a dangerous link. | "Written by other people" |
| P6 | **Delete means gone, everywhere on screen.** Caches, open panels and citations all update immediately. | "When I delete something, it's gone" |

## 2. Architecture

```
Browser ──same-origin──▶ Next.js (frontend)
   │                        ├─ Server Components: initial reads (forward cookie to API)
   │                        ├─ proxy.ts: optimistic auth redirect only (no /api)
   │                        └─ rewrites: /api/*  ──▶  Express API (backend)
   └─ fetch /api/* (cookie sent automatically, no CORS)
```

### Decisions

**D1. One origin, using `rewrites()` to reach Express (not CORS, not a token in JS).**
Express sets an `httpOnly; Secure; SameSite=Lax` session cookie. Because the browser only ever talks to the Next origin, the cookie is first-party. We need no CORS configuration, and there is no token in JavaScript for an XSS bug to steal.
*Trade-off:* every request goes through one extra hop. That's acceptable at this scale.

**D2. `proxy.ts` does an optimistic redirect only, and its matcher excludes `/api`.**
Next 16 buffers proxied request bodies, with a default limit of 10 MB (`proxyClientMaxBodySize`). If the proxy ran on `/api/documents` uploads, a large PDF would be **silently truncated**. The proxy only checks whether a session cookie exists and redirects to `/login` if not. Real authorization always happens in Express.

**D3. Reads: Server Components plus a server-only data layer. Interactive state: TanStack Query.**
- `lib/api/server.ts` (`import 'server-only'`) forwards the incoming cookie to Express. Layouts and pages use it for first paint: the user, the document list and chat history.
- Client-side, TanStack Query handles everything that changes while the page is open:
  - polling ingestion status
  - upload and delete mutations, with immediate (optimistic) updates on screen
  - invalidating cached data after the chat stream finishes
- We don't use Server Actions as an API layer. Express is the backend; a second mutation path would duplicate the authorization logic.

> **Implementation note (v1):** Until the Express API exists, every read goes through TanStack Query against `/api`, served by MSW in development (`NEXT_PUBLIC_API_MOCKING=enabled`). The session check is client-side (`AppShell` calls `/api/auth/me`), backed by `proxy.ts`. Moving the first-paint reads into Server Components through `lib/api/server.ts` is a follow-up once the backend can receive the forwarded cookie.

**D4. Cache Components rules.**
Anything that reads the session sits inside `<Suspense>`. The `(app)` layout does not `await` the session at the top level. Instead it passes a `userPromise` to a `UserProvider` (per the Next 16 "Authentication with Cache Components" guide). Per-user data is **never** in a shared `use cache` scope. Only `use cache: private` is allowed, or no caching at all. If a route needs to block, `export const instant = false` is the documented way out.

**D5. Contract first: shared zod schemas, MSW mocks.**
`packages/shared` holds the zod schemas and inferred types (User, Document, DocumentVersion, Chat, Message, Citation, and the stream events). Both apps import it. MSW mocks this contract, so the frontend can be built and tested before the backend exists.
*Prerequisite:* move `.git` from `frontend/` to the repo root and set up a pnpm workspace (`frontend`, `backend`, `packages/shared`).

## 3. Routes

```
app/
  (marketing)/page.tsx          Landing page: static, prerendered
  (auth)/login/page.tsx         Login
  (auth)/signup/page.tsx        Sign-up
  (app)/layout.tsx              App shell: sidebar + UserProvider (inside Suspense)
  (app)/chat/page.tsx           New chat (empty state, suggested questions)
  (app)/chat/[chatId]/page.tsx  Conversation + sources panel
  (app)/documents/page.tsx      Library: upload, status, versions, delete
  (app)/documents/[id]/page.tsx Document detail: summary, versions, page preview
  (app)/error.tsx, not-found.tsx
proxy.ts                        Optimistic redirect (matcher excludes /api, /_next, static files)
```

All application code lives under `src/`. Route files in `src/app` stay thin and render a view. (`src/pages` is not used: Next.js would treat it as the Pages Router.)

```
src/
  app/         Next.js routes only: metadata + Suspense, then render a view
  views/       Route-level screens that own data loading (ChatPage, DocumentsPage, …)
  features/    Feature pieces: auth/, chat/, documents/ (PascalCase component files)
  components/  Generic building blocks: ui/ (Button, Dialog, Tooltip…), layout/, loaders/
  hooks/       auth/, chat/, documents/: TanStack Query hooks, useChatStream, useUploadQueue
  api/         client.ts (fetch wrapper), auth.ts, localStore.ts (static stand-in)
  constants/   ROUTES, API_ROUTES, QUERY_KEYS, enums, labels/* (all UI copy); barrel index.ts
  types/       zod contract schemas + inferred types, UI state types
  utils/       cn, formatters, citations, document helpers, errors
  providers/   AppProviders (QueryClient, tooltips, toasts, 401 handling)
  styles/      globals.css (design tokens)
```

Conventions: no inline user-facing strings or paths (use `constants/`), `interface XxxProps` above each component, `handleXxx` for handlers, early returns or `renderContent()` instead of nested ternaries, `data-testid` on actions, Prettier (single quotes, width 100).

## 4. Screens

### 4.1 App shell + chat (the core screen)

```
┌────────────┬──────────────────────────────────────┬───────────────────────┐
│ ◧ DocChat  │  Chat: Lease questions        Scope ▾│  Sources        ✕     │
│            │                                      │                       │
│ + New chat │  You                                 │ [1] Lease_2025.pdf    │
│            │  What is the notice period?          │     v3 · p. 12        │
│ CHATS      │                                      │  "…either party may   │
│  Lease q's │  Assistant                           │  terminate with 60    │
│  Policy…   │  The notice period is 60 days [1],   │  days' written…"      │
│            │  except during the first year where  │  Open page →          │
│ DOCUMENTS  │  it is 30 days [2].                  │                       │
│  ● Lease   │  ── Sources: [1] Lease v3 p12        │ [2] Lease_2025.pdf    │
│    v3      │              [2] Lease v3 p13        │     v3 · p. 13        │
│  ◌ Policy  │                                      │  …                    │
│   parsing… │ ┌──────────────────────────────────┐ │                       │
│ Manage →   │ │ Ask about your documents…    ⏎   │ │                       │
│ ─────────  │ └──────────────────────────────────┘ │                       │
│ user@… ⎋   │  Answers only from your documents.   │                       │
└────────────┴──────────────────────────────────────┴───────────────────────┘
```

- **Citations**
  - `[n]` chips are buttons. Clicking one opens the Sources panel scrolled to that source.
  - Hovering or focusing a chip shows a tooltip with the document name, version, page and the first line of the passage.
  - Chips are generated **only from the `citations` array in the response**. A `[n]` in the answer text with no matching citation is removed and never rendered as a chip. This mirrors the server-side citation check.
- **"Not found" answers** get their own calm, neutral style with an info icon, not red. They say "I couldn't find this in your documents" and suggest rephrasing or checking that the right documents are in scope.
- **Scope selector**: ask across all ready documents (the default) or pick specific ones. Documents that are still processing are listed but can't be selected, with a reason shown.
- **Streaming**
  - Tokens stream in, and a Stop button cancels the request (AbortController).
  - Citations are attached on the `citations` event. Until then, chips render as placeholders.
  - Screen readers hear the answer once, when it completes (`aria-live="polite"`), not one token at a time.
- **Deleted sources**: a citation pointing to a deleted document shows as "Source deleted" with no snippet. The client never keeps a copy of a deleted document's text.
- **Responsive layout**: below `lg` the Sources panel becomes a bottom sheet; below `md` the sidebar becomes a drawer.

### 4.2 Documents library

```
┌ Documents ───────────────────────────────────────────── [ Upload ] ┐
│ ┌──────────────────────── Drop PDF, DOCX, TXT, MD · max 50 MB ───┐ │
│ └────────────────────────────────────────────────────────────────┘ │
│ Name                 Version  Status                 Updated    ⋯ │
│ Lease_2025.pdf       v3       ● Ready · 48 pages     2m ago     ⋯ │
│ HR_Policy.pdf        v1       ◌ Embedding  ▓▓▓▓░ 70% just now   ⋯ │
│ Scan_001.pdf         v1       ✕ No text found (scanned?) Retry  ⋯ │
└────────────────────────────────────────────────────────────────────┘
```

- **Upload** (via `XMLHttpRequest`, because `fetch` has no upload-progress events):
  - The progress bar shows bytes sent. After that, the row shows the server-side stages: `queued → parsing → embedding → ready | failed`.
  - The status comes from the server, so it survives a page reload.
- **Replace with new version**:
  - Available from the row's `⋯` menu, or by uploading a file with the same name, after a confirmation prompt.
  - While the new version is processing, the old version stays active and the row reads "v4 processing, answers still use v3".
  - When v4 is ready, it takes over.
- **Version history** (on the detail page): each version shows its date, its status, and an "Active" or "Superseded" badge. Superseded versions are never used to answer questions.
- **Delete dialog**: it states exactly what will be removed: "the file, all N versions, its search index and its summary. Citations in past chats will show 'Source deleted'." Deleting requires typing nothing (no type-the-name step), but it can't be undone, and the dialog says so.
- **Failures** are shown in language the user can act on:
  - unsupported type
  - too large
  - password-protected
  - no extractable text (a scanned image)

  Every failure offers Retry or Remove.

### 4.3 Document detail

- An auto-generated summary and 3–5 suggested questions (for documents "written by other people"). Clicking a question starts a chat scoped to that document.
- Page count, table count and parse warnings, for example "4 tables were detected and converted".
- Version history, plus a page viewer that citations can open with `#page=12`.

### 4.4 Auth

- Email and password forms, validated with zod on the client for quick feedback. Validation runs again on the server.
- Errors are deliberately vague, for example "Email or password is incorrect", so the form never reveals whether an account exists.
- Password rules are shown inline. Login submits only once, and the button disables while a request is pending.

## 5. Chat streaming contract

`POST /api/chats/:id/messages` returns `text/event-stream`. It's read with `fetch` plus a `ReadableStream`; `EventSource` can't send a POST.

| event | payload | UI effect |
|-------|---------|-----------|
| `meta` | `{ messageId, scope }` | Create the assistant bubble |
| `token` | `{ text }` | Append text |
| `citations` | `Citation[]` | Turn citation markers into chips |
| `no_answer` | `{ reason }` | Switch to the "not found" style |
| `done` | `{ usage? }` | Finish, invalidate cached `['chats']` data, announce to screen readers |
| `error` | `{ code, message }` | Show inline Retry; keep the partial text, labeled "interrupted" |

```ts
type Citation = {
  index: number; chunkId: string;
  documentId: string; versionId: string; versionNumber: number;
  documentName: string; page: number | null; snippet: string;
  status: 'active' | 'deleted';
}
```

## 6. Security on the client

1. **Model output is rendered as markdown with raw HTML turned off** (`react-markdown`, no `rehype-raw`).
   - Links in answers are shown as text with the domain visible, not as clickable `<a>` tags. A document planted with a prompt injection could otherwise trick the model into producing a phishing link.
   - Images in model output are never rendered.
2. **CSP** is set in `next.config.ts` headers: `default-src 'self'`, no `unsafe-eval` in production, `frame-ancestors 'none'`.
3. **Logout and session expiry** run `queryClient.clear()` and do a full page reload, so the next person on a shared device sees nothing from the last session.
4. **A 401 from any `/api` call** triggers one central handler that clears client state and redirects to `/login?next=…`. The `next` value is validated to be a same-origin path.
5. **No document text in analytics, error reporting or console logs.** Error reports carry IDs only.
6. **Client-side file checks** (type, size) are for user experience only. The server enforces the real limits.

## 7. Design system

- **Tailwind v4 `@theme` tokens** in `globals.css`.
  - Semantic colors only: `--color-surface`, `--color-muted`, `--color-accent`, `--color-success`, `--color-warning`, `--color-danger`.
  - Light and dark themes are handled with tokens, not `dark:` overrides scattered through components.
- **Typography:** Geist Sans for the interface and Geist Mono for page and version labels. Message text is set to a 68ch maximum width so it stays readable.
- **Components:** shadcn/ui on Radix primitives (Dialog, DropdownMenu, Tooltip, Toast), giving us keyboard and screen-reader support for free. Icons come from `lucide-react`.
- **Motion:** at most 150–200 ms, and none when `prefers-reduced-motion` is set.
- **Accessibility:**
  - Meets WCAG 2.2 AA.
  - Every action can be done from the keyboard (`⌘K` new chat, `Enter` to send, `Shift+Enter` for a new line).
  - Focus is visible everywhere.
  - Status is never shown by color alone; each status has an icon and text.

## 8. Testing

| Layer | Tool | What it covers |
|-------|------|----------------|
| Unit | Vitest | SSE parser, citation-marker resolution (marker without a matching citation is removed), status mapping |
| Component | React Testing Library + MSW | AssistantMessage states (streaming, answered, no_answer, error, deleted source), DeleteDialog, UploadDropzone |
| End-to-end | Playwright | Sign up → upload → wait for ready → ask → open citation; replace version → answer cites v2; delete → document gone and citation shows "Source deleted"; user B cannot open user A's `/documents/:id` |

## 9. Out of scope for v1 (and why)

- **Chat sharing or teams.** It conflicts with "nobody else should ever see them" until access control is designed properly.
- **Editing a sent message or regenerating answers on alternate branches.** These would make the chat history more complex without making answers more trustworthy.
- **Offline support or a PWA.** It means caching document content on the device, which works against the privacy requirement.
- **Internationalization.** The text is kept in one place, so translation can be added later.

## 10. Build order

1. Workspace restructure, `packages/shared` schemas, MSW handlers, design tokens and `components/ui`.
2. Auth pages, `proxy.ts`, `(app)` shell with `UserProvider`.
3. Documents library: upload with progress, polling status, delete dialog, version replace.
4. Chat: `useChatStream`, AssistantMessage states, citation chips, Sources panel.
5. Document detail: summary, suggested questions, page viewer.
6. Playwright end-to-end tests against MSW, then against the real API.
