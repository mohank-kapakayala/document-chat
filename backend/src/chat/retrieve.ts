import type pg from "pg";
import { toVectorLiteral, type Embedder } from "../ingestion/embed.ts";

export interface RetrievedChunk {
  chunkId: string;
  documentId: string;
  versionId: string;
  versionNumber: number;
  documentName: string;
  page: number | null;
  content: string;
  similarity: number;
}

export interface RetrieveOptions {
  userId: string;
  question: string;
  /** Empty = all of the user's ready documents. */
  scopeDocumentIds: string[];
  limit: number;
  minSimilarity: number;
}

/** Finds the user's supporting chunks for a question. Postgres or in-memory. */
export type Retriever = (options: RetrieveOptions) => Promise<RetrievedChunk[]>;

export function createPgRetriever(pool: pg.Pool, embedder: Embedder): Retriever {
  return (options) => retrieveChunks(pool, embedder, options);
}

/**
 * Semantic search over the user's own chunks. Only chunks of each document's ACTIVE
 * version qualify, so replaced versions and other users' documents can never be returned.
 * Chunks below the similarity threshold are dropped: no support means no answer.
 */
export async function retrieveChunks(
  pool: pg.Pool,
  embedder: Embedder,
  { userId, question, scopeDocumentIds, limit, minSimilarity }: RetrieveOptions,
): Promise<RetrievedChunk[]> {
  const queryVector = toVectorLiteral(await embedder.embedQuery(question));
  const { rows } = await pool.query<RetrievedChunk>(
    `select c.id as "chunkId", c.document_id as "documentId", c.version_id as "versionId",
            v.version_number as "versionNumber", d.name as "documentName", c.page, c.content,
            1 - (c.embedding <=> $2::vector) as similarity
     from chunks c
     join documents d on d.id = c.document_id and d.active_version_id = c.version_id and d.user_id = $1
     join document_versions v on v.id = c.version_id
     where c.user_id = $1
       and (cardinality($3::uuid[]) = 0 or c.document_id = any($3::uuid[]))
     order by c.embedding <=> $2::vector
     limit $4`,
    [userId, queryVector, scopeDocumentIds, limit],
  );
  return rows.filter((row) => row.similarity >= minSimilarity);
}
