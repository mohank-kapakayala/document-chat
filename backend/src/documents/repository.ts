import type pg from "pg";
import { REMOVED_ANSWER_TEXT } from "../chat/repository.ts";
import { GENERIC_FAILURE } from "../ingestion/worker.ts";

// Response shapes. They match frontend/src/types/document.ts exactly.
export interface DocumentVersionDto {
  id: string;
  versionNumber: number;
  status: "queued" | "parsing" | "embedding" | "ready" | "failed";
  progress: number;
  failureReason: string | null;
  sizeBytes: number;
  pageCount: number | null;
  /** A retry could succeed: the last failure wasn't deterministic, and the file is still kept. */
  canRetry: boolean;
  /** The text contains instructions aimed at an AI. Shown as a warning; never obeyed. */
  containsInstructions: boolean;
  createdAt: string;
}

export interface DocumentDto {
  id: string;
  name: string;
  mimeType: string;
  activeVersionId: string | null;
  latestVersion: DocumentVersionDto;
  versions: DocumentVersionDto[];
  updatedAt: string;
}

interface DocumentRow {
  id: string;
  name: string;
  mime_type: string;
  active_version_id: string | null;
  updated_at: Date;
}

interface VersionRow {
  id: string;
  document_id: string;
  version_number: number;
  status: DocumentVersionDto["status"];
  progress: number;
  failure_reason: string | null;
  size_bytes: number;
  page_count: number | null;
  contains_instructions: boolean;
  has_file: boolean;
  created_at: Date;
}

const VERSION_COLUMNS = `id, document_id, version_number, status, progress, failure_reason,
  size_bytes, page_count, contains_instructions, file is not null as has_file, created_at`;

function toVersionDto(row: VersionRow): DocumentVersionDto {
  return {
    id: row.id,
    versionNumber: row.version_number,
    status: row.status,
    progress: row.progress,
    failureReason: row.failure_reason,
    sizeBytes: row.size_bytes,
    pageCount: row.page_count,
    canRetry: row.status === "failed" && row.has_file && row.failure_reason === GENERIC_FAILURE,
    containsInstructions: row.contains_instructions,
    createdAt: row.created_at.toISOString(),
  };
}

function toDocumentDto(row: DocumentRow, versionRows: VersionRow[]): DocumentDto {
  const versions = versionRows
    .filter((version) => version.document_id === row.id)
    .sort((a, b) => a.version_number - b.version_number)
    .map(toVersionDto);
  return {
    id: row.id,
    name: row.name,
    mimeType: row.mime_type,
    activeVersionId: row.active_version_id,
    latestVersion: versions.at(-1)!,
    versions,
    updatedAt: row.updated_at.toISOString(),
  };
}

type Queryable = pg.Pool | pg.PoolClient;

/** Every query takes the owner's id: a document id alone never reaches another user's data. */
export function createDocumentRepository(pool: pg.Pool) {
  async function load(db: Queryable, userId: string, documentId?: string): Promise<DocumentDto[]> {
    const { rows: documents } = await db.query<DocumentRow>(
      `select id, name, mime_type, active_version_id, updated_at from documents
       where user_id = $1 and ($2::uuid is null or id = $2)
       order by updated_at desc`,
      [userId, documentId ?? null],
    );
    if (documents.length === 0) return [];
    const { rows: versions } = await db.query<VersionRow>(
      `select ${VERSION_COLUMNS} from document_versions
       where user_id = $1 and document_id = any($2::uuid[])`,
      [userId, documents.map((document) => document.id)],
    );
    return documents.map((document) => toDocumentDto(document, versions));
  }

  return {
    list: (userId: string) => load(pool, userId),

    async get(userId: string, documentId: string): Promise<DocumentDto | null> {
      return (await load(pool, userId, documentId))[0] ?? null;
    },

    /** Creates a document, or adds the next version to an existing one the user owns. */
    async addVersion(input: {
      userId: string;
      documentId?: string;
      name: string;
      mimeType: string;
      file: Buffer;
    }): Promise<{ document: DocumentDto; versionId: string } | null> {
      const client = await pool.connect();
      try {
        await client.query("begin");
        let documentId = input.documentId;
        if (documentId) {
          // Lock the document row so two uploads can't take the same version number.
          const { rowCount } = await client.query(
            "select 1 from documents where id = $1 and user_id = $2 for update",
            [documentId, input.userId],
          );
          if (rowCount === 0) {
            await client.query("rollback");
            return null;
          }
        } else {
          const { rows } = await client.query<{ id: string }>(
            "insert into documents (user_id, name, mime_type) values ($1, $2, $3) returning id",
            [input.userId, input.name, input.mimeType],
          );
          documentId = rows[0]!.id;
        }
        const { rows } = await client.query<{ id: string }>(
          `insert into document_versions (document_id, user_id, version_number, size_bytes, file)
           values ($1, $2,
             (select coalesce(max(version_number), 0) + 1 from document_versions where document_id = $1),
             $3, $4)
           returning id`,
          [documentId, input.userId, input.file.length, input.file],
        );
        await client.query("update documents set updated_at = now() where id = $1", [documentId]);
        await client.query("commit");
        const [document] = await load(pool, input.userId, documentId);
        return { document: document!, versionId: rows[0]!.id };
      } catch (err) {
        await client.query("rollback").catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    },

    /** Re-queues the latest version if it failed. Returns its id, or null if there is nothing to retry. */
    async requeueFailed(userId: string, documentId: string): Promise<string | null> {
      const { rows } = await pool.query<{ id: string }>(
        `update document_versions set status = 'queued', progress = 0, failure_reason = null
         where id = (select id from document_versions
                     where document_id = $1 and user_id = $2
                     order by version_number desc limit 1)
           and status = 'failed' and file is not null and failure_reason = $3
         returning id`,
        [documentId, userId, GENERIC_FAILURE],
      );
      return rows[0]?.id ?? null;
    },

    /**
     * Hard delete. Versions and chunks (vectors) go with the document by cascade; past
     * answers that cited it are replaced by a "removed" notice (their text came from it),
     * their citations lose the quoted text, and chats stop scoping to it.
     */
    async remove(userId: string, documentId: string): Promise<boolean> {
      const client = await pool.connect();
      try {
        await client.query("begin");
        const { rowCount } = await client.query(
          "delete from documents where id = $1 and user_id = $2",
          [documentId, userId],
        );
        if (rowCount === 0) {
          await client.query("rollback");
          return false;
        }
        await client.query(
          `update chats set scope_document_ids = array_remove(scope_document_ids, $1::uuid)
           where user_id = $2 and $1::uuid = any(scope_document_ids)`,
          [documentId, userId],
        );
        await client.query(
          `update messages m set content = $3, citations = (
             select jsonb_agg(case when c->>'documentId' = $1
                                   then c || '{"snippet": "", "status": "deleted"}'::jsonb
                                   else c end)
             from jsonb_array_elements(m.citations) c)
           from chats ch
           where ch.id = m.chat_id and ch.user_id = $2
             and m.citations @> jsonb_build_array(jsonb_build_object('documentId', $1::text))`,
          [documentId, userId, REMOVED_ANSWER_TEXT],
        );
        await client.query("commit");
        return true;
      } catch (err) {
        await client.query("rollback").catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    },
  };
}

export type DocumentRepository = ReturnType<typeof createDocumentRepository>;
