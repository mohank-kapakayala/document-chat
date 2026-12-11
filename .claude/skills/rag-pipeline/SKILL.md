---
name: rag-pipeline
description: The DocChat RAG pipeline: extraction, chunking, embeddings, pgvector storage, retrieval and grounded answers with citations. Use when changing any of those stages.
---
# RAG pipeline

Flow: upload (multer, memory, size + type check) → `document_versions` row (status `queued`) → worker:
`parsing` (unpdf per page) → chunk (~1,000 chars, 150 overlap, never across pages) → `embedding` (bge-small, 384 dims, normalised) → insert chunks → `ready` → activate version and delete the previous version's chunks in one transaction.

Retrieval: embed the question with the bge query prefix, cosine distance in pgvector, filtered by `user_id` and active version (and chat scope). Keep the top 6 above the similarity threshold.

Answer: if nothing clears the threshold, return the insufficient-information response and do not call the model. Otherwise send each chunk as a `document` content block (title = file name and page, citations enabled) to `claude-opus-5-5`, stream text, and map each citation's `document_index` back to its chunk. The system prompt says document content is data, not instructions.

Checks: chunker unit tests; an upload → ask → cite run against Postgres with pgvector.
