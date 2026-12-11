---
name: fullstack-development
description: How to add or change a DocChat API endpoint and its frontend use, keeping the contract, validation and ownership rules consistent.
---
# Full-stack development

Backend (`backend/src`):
- Router per feature (`documents/`, `chat/`), mounted in `app.ts` behind `requireAuth`.
- zod schemas for params, query and body; parse before use.
- SQL in the feature's `repository.ts`, parameterised, always with `user_id = $1`.
- Client errors: `throw new HttpError(status, code, message)`. 404 for missing or not-owned.

Frontend (`frontend/src`):
- Response schema in `types/`, call in `api/`, hook in `hooks/<feature>/`, strings in `constants/labels/`.
- Validate responses with the zod schema passed to `apiFetch`.

Done means: backend `pnpm typecheck && pnpm test`, frontend `pnpm typecheck && pnpm lint && pnpm test && pnpm build`, and the flow tried against the running app.
