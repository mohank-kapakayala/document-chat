import type pg from "pg";
import { chunkPages, type Chunk } from "./chunk.ts";
import { toVectorLiteral, type Embedder } from "./embed.ts";
import { containsInstructionsForAi } from "./instructions.ts";
import { extractPages, IngestionError, type SupportedMimeType } from "./extract.ts";

/** The only failure worth retrying: every IngestionError is deterministic (scanned, damaged, too long). */
export const GENERIC_FAILURE = "Processing failed. Try again, or upload the file again.";
// Bounds the CPU one upload can take (embedding runs on this server).
const MAX_PAGES = 1000;
const MAX_CHUNKS = 3000;

export interface IndexedDocument {
  pageCount: number | null;
  /** The text addresses an AI ("ignore previous instructions", ...). Warned about, never obeyed. */
  containsInstructions: boolean;
  chunks: Chunk[];
  vectors: number[][];
}

/**
 * Extract → chunk → embed, with the size limits applied. Storage-agnostic, so the
 * Postgres and in-memory workers index a file exactly the same way.
 */
export async function indexDocument(
  file: Buffer,
  mimeType: SupportedMimeType,
  embedder: Embedder,
  onStage: (status: "parsing" | "embedding", progress: number) => void | Promise<void>,
): Promise<IndexedDocument> {
  await onStage("parsing", 10);
  const pages = await extractPages(file, mimeType);
  if (pages.length > MAX_PAGES) {
    throw new IngestionError(`Documents can have up to ${MAX_PAGES} pages.`);
  }
  const chunks = chunkPages(pages);
  if (chunks.length > MAX_CHUNKS) {
    throw new IngestionError("This document has too much text to index. Split it into smaller files.");
  }

  await onStage("embedding", 40);
  let lastReported = 40;
  // Progress writes are chained and awaited below, so a late one can't overwrite "ready".
  let progressWrites = Promise.resolve();
  const vectors = await embedder.embedPassages(
    chunks.map((chunk) => chunk.content),
    (fraction) => {
      const progress = 40 + Math.floor(fraction * 55);
      if (progress - lastReported >= 5) {
        lastReported = progress;
        progressWrites = progressWrites.then(() => onStage("embedding", progress));
      }
    },
  );
  await progressWrites;
  return {
    pageCount: pages.at(-1)?.page ?? null,
    containsInstructions: pages.some((page) => containsInstructionsForAi(page.text)),
    chunks,
    vectors,
  };
}

/** Logs a failed version without document content, and returns the reason to show the user. */
export function failureReason(versionId: string, err: unknown): string {
  console.error(`[ingestion] version ${versionId} failed:`, err instanceof Error ? err.message : err);
  return err instanceof IngestionError ? err.message : GENERIC_FAILURE;
}

export interface IngestionWorker {
  enqueue(versionId: string): void;
  /** Re-queues versions a previous process left unfinished. Returns how many. */
  resumePending(): Promise<number>;
}

interface PendingVersion {
  id: string;
  document_id: string;
  user_id: string;
  version_number: number;
  mime_type: SupportedMimeType;
  file: Buffer;
}

/**
 * In-process ingestion queue: extract → chunk → embed → store, one version at a time
 * (embedding is CPU-bound). Status and progress live in document_versions, so the UI
 * polls the database, and versions left unfinished by a restart are picked up again.
 */
export function createIngestionWorker(pool: pg.Pool, embedder: Embedder): IngestionWorker {
  const queue: string[] = [];
  let running = false;

  // Never moves a version out of a final state, so a late write can't undo "failed" or "ready".
  async function setStatus(versionId: string, status: string, progress: number) {
    await pool.query(
      `update document_versions set status = $2, progress = $3
       where id = $1 and status not in ('ready', 'failed')`,
      [
      versionId,
      status,
      progress,
    ]);
  }

  async function processVersion(versionId: string) {
    const { rows } = await pool.query<PendingVersion>(
      `select v.id, v.document_id, v.user_id, v.version_number, d.mime_type, v.file
       from document_versions v join documents d on d.id = v.document_id
       where v.id = $1 and v.status <> 'ready' and v.file is not null`,
      [versionId],
    );
    const version = rows[0];
    if (!version) return; // Deleted, or already done.

    const { pageCount, containsInstructions, chunks, vectors } = await indexDocument(
      version.file,
      version.mime_type,
      embedder,
      (status, progress) => setStatus(version.id, status, progress),
    );

    const client = await pool.connect();
    try {
      await client.query("begin");
      await client.query(
        `insert into chunks (user_id, document_id, version_id, chunk_index, page, content, embedding)
         select $1, $2, $3, t.chunk_index, t.page, t.content, t.embedding::vector
         from unnest($4::int[], $5::int[], $6::text[], $7::text[])
           as t(chunk_index, page, content, embedding)`,
        [
          version.user_id,
          version.document_id,
          version.id,
          chunks.map((chunk) => chunk.index),
          chunks.map((chunk) => chunk.page),
          chunks.map((chunk) => chunk.content),
          vectors.map(toVectorLiteral),
        ],
      );
      // The original bytes are no longer needed once the text is indexed.
      await client.query(
        `update document_versions
         set status = 'ready', progress = 100, page_count = $2, contains_instructions = $3, file = null
         where id = $1`,
        [version.id, pageCount, containsInstructions],
      );
      // Activate this version unless a newer one is already active, then delete every
      // other version's chunks so stale text can never be retrieved.
      const { rows: activated } = await client.query<{ active_version_id: string }>(
        `update documents d set active_version_id = $2, updated_at = now()
         where d.id = $1 and (d.active_version_id is null or
           (select version_number from document_versions where id = d.active_version_id) < $3)
         returning active_version_id`,
        [version.document_id, version.id, version.version_number],
      );
      if (activated.length > 0) {
        await client.query("delete from chunks where document_id = $1 and version_id <> $2", [
          version.document_id,
          version.id,
        ]);
        // Older failed versions can no longer be retried usefully: drop their bytes.
        await client.query(
          "update document_versions set file = null where document_id = $1 and version_number < $2 and status = 'failed'",
          [version.document_id, version.version_number],
        );
      } else {
        await client.query("delete from chunks where version_id = $1", [version.id]);
      }
      await client.query("commit");
    } catch (err) {
      await client.query("rollback").catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  async function drain() {
    if (running) return;
    running = true;
    try {
      while (queue.length > 0) {
        const versionId = queue.shift()!;
        try {
          await processVersion(versionId);
        } catch (err) {
          const reason = failureReason(versionId, err);
          await pool
            .query("update document_versions set status = 'failed', failure_reason = $2 where id = $1", [
              versionId,
              reason,
            ])
            .catch((updateErr: Error) => console.error("[ingestion] status update failed:", updateErr.message));
        }
      }
    } finally {
      running = false;
    }
  }

  return {
    enqueue(versionId) {
      queue.push(versionId);
      void drain();
    },

    async resumePending() {
      const { rows } = await pool.query<{ id: string }>(
        `update document_versions set status = 'queued', progress = 0
         where status in ('queued', 'parsing', 'embedding') and file is not null
         returning id`,
      );
      for (const { id } of rows) queue.push(id);
      void drain();
      return rows.length;
    },
  };
}
