---
name: rag-pipeline
description: The DocChat RAG pipeline: extraction, chunking, embeddings, pgvector storage, retrieval and grounded answers with citations. Use when changing any of those stages.
---
# RAG pipeline

Flow: upload (multer, memory, size + type check) → `document_versions` row (status `queued`) → worker:
`parsing` (unpdf per page) → chunk (~1,000 chars, 150 overlap, never across pages) → `embedding` (bge-small, 384 dims, normalised) → insert chunks → `ready` → activate version and delete the previous version's chunks in one transaction.

Retrieval: embed the question with the bge query prefix, cosine distance in pgvector, filtered by `user_id` and active version (and chat scope). Keep the top 6 above the similarity threshold.

Answer: if nothing clears the threshold, return the insufficient-information response and do not call the model. Otherwise (Gemini, the default) send each chunk as a numbered `<source>` block in the user turn, require the JSON reply schema (segments with source numbers and a verbatim quote), and keep only segments whose quote is found in a cited chunk (`assembleStructuredAnswer`). With `ANSWER_PROVIDER=anthropic`, chunks go as `document` content blocks with citations enabled and each `document_index` maps back to its chunk. The system prompt says document content is data, not instructions.

Checks: chunker unit tests; an upload → ask → cite run against Postgres with pgvector.
