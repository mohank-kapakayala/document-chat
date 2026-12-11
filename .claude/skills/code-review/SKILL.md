---
name: code-review
description: DocChat review checklist before a milestone is called done. Security and isolation first, then correctness, then quality.
---
# Code review

Review the diff in this order and report `file:line` + failure scenario + fix:

1. Security: missing `requireAuth`; queries without `user_id`; SQL string building; secrets in code or logs.
2. Isolation: retrieval limited to the user's active versions; delete removes chunks and blanks cited snippets.
3. Grounding: no answer without retrieved support; every citation maps to a real chunk.
4. Errors: none swallowed; client errors use HttpError; failed ingestion sets status `failed` with a reason.
5. Contract: backend response shape matches the frontend zod schema.
6. Quality: no duplicated logic, no unused code, no new abstraction with one caller.

Then run the package's typecheck and tests and include the real output. For a deeper independent pass, use the security-reviewer agent.
