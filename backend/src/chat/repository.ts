import type pg from "pg";

// Response shapes. They match frontend/src/types/chat.ts exactly.
export interface CitationDto {
  index: number;
  chunkId: string;
  documentId: string;
  versionId: string;
  versionNumber: number;
  documentName: string;
  page: number | null;
  snippet: string;
  /** The exact text that supports the answer, to highlight inside snippet; null if unknown. */
  highlight: string | null;
  /** superseded = the cited version is no longer the document's active version (computed on read). */
  status: "active" | "deleted" | "superseded";
}

export interface MessageDto {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations: CitationDto[];
  noAnswer: boolean;
  createdAt: string;
}

export interface ChatSummaryDto {
  id: string;
  title: string;
  updatedAt: string;
}

export interface ChatDto extends ChatSummaryDto {
  scopeDocumentIds: string[];
  messages: MessageDto[];
}

export const DEFAULT_CHAT_TITLE = "New chat";

/** Replaces an answer that used a deleted document: deleted means gone, chats included. */
export const REMOVED_ANSWER_TEXT = "This answer was removed because a document it used was deleted.";

/**
 * Marks citations whose version is no longer active, so old answers from a replaced
 * version are visibly outdated. activeVersionByDocument maps document id → active version id.
 */
export function markSupersededCitations(
  messages: MessageDto[],
  activeVersionByDocument: Map<string, string | null>,
): MessageDto[] {
  return messages.map((message) => ({
    ...message,
    citations: message.citations.map((stored) => {
      // Answers saved before highlights existed have no highlight field.
      const citation: CitationDto = { ...stored, highlight: stored.highlight ?? null };
      if (citation.status !== "active") return citation;
      const active = activeVersionByDocument.get(citation.documentId);
      return active && active !== citation.versionId ? { ...citation, status: "superseded" as const } : citation;
    }),
  }));
}
export const TITLE_MAX_LENGTH = 80;

interface ChatRow {
  id: string;
  title: string;
  scope_document_ids: string[];
  updated_at: Date;
}

interface MessageRow {
  id: string;
  role: MessageDto["role"];
  content: string;
  citations: CitationDto[];
  no_answer: boolean;
  created_at: Date;
}

const toMessageDto = (row: MessageRow): MessageDto => ({
  id: row.id,
  role: row.role,
  content: row.content,
  citations: row.citations,
  noAnswer: row.no_answer,
  createdAt: row.created_at.toISOString(),
});

/** Every query is scoped by the owner's id. */
export function createChatRepository(pool: pg.Pool) {
  /** Keeps only ids of documents this user owns, so a chat can't scope to someone else's. */
  async function ownedDocumentIds(userId: string, ids: string[]): Promise<string[]> {
    if (ids.length === 0) return [];
    const { rows } = await pool.query<{ id: string }>(
      "select id from documents where user_id = $1 and id = any($2::uuid[])",
      [userId, ids],
    );
    const owned = new Set(rows.map((row) => row.id));
    return ids.filter((id) => owned.has(id));
  }

  async function get(userId: string, chatId: string): Promise<ChatDto | null> {
    const { rows } = await pool.query<ChatRow>(
      "select id, title, scope_document_ids, updated_at from chats where id = $1 and user_id = $2",
      [chatId, userId],
    );
    const chat = rows[0];
    if (!chat) return null;
    const { rows: messages } = await pool.query<MessageRow>(
      `select id, role, content, citations, no_answer, created_at from messages
       where chat_id = $1 order by created_at, id`,
      [chat.id],
    );
    const dtos = messages.map(toMessageDto);
    const citedDocumentIds = [...new Set(dtos.flatMap((m) => m.citations.map((c) => c.documentId)))];
    const { rows: active } = citedDocumentIds.length
      ? await pool.query<{ id: string; active_version_id: string | null }>(
          "select id, active_version_id from documents where user_id = $1 and id = any($2::uuid[])",
          [userId, citedDocumentIds],
        )
      : { rows: [] };
    return {
      id: chat.id,
      title: chat.title,
      updatedAt: chat.updated_at.toISOString(),
      scopeDocumentIds: chat.scope_document_ids,
      messages: markSupersededCitations(dtos, new Map(active.map((row) => [row.id, row.active_version_id]))),
    };
  }

  return {
    get,

    async list(userId: string): Promise<ChatSummaryDto[]> {
      const { rows } = await pool.query<ChatRow>(
        "select id, title, updated_at from chats where user_id = $1 order by updated_at desc",
        [userId],
      );
      return rows.map((row) => ({ id: row.id, title: row.title, updatedAt: row.updated_at.toISOString() }));
    },

    async create(userId: string, scopeDocumentIds: string[]): Promise<ChatDto> {
      const scope = await ownedDocumentIds(userId, scopeDocumentIds);
      const { rows } = await pool.query<{ id: string }>(
        "insert into chats (user_id, title, scope_document_ids) values ($1, $2, $3) returning id",
        [userId, DEFAULT_CHAT_TITLE, scope],
      );
      return (await get(userId, rows[0]!.id))!;
    },

    async updateScope(userId: string, chatId: string, scopeDocumentIds: string[]): Promise<ChatDto | null> {
      const scope = await ownedDocumentIds(userId, scopeDocumentIds);
      const { rowCount } = await pool.query(
        "update chats set scope_document_ids = $3 where id = $1 and user_id = $2",
        [chatId, userId, scope],
      );
      return rowCount ? get(userId, chatId) : null;
    },

    async remove(userId: string, chatId: string): Promise<boolean> {
      const { rowCount } = await pool.query("delete from chats where id = $1 and user_id = $2", [
        chatId,
        userId,
      ]);
      return (rowCount ?? 0) > 0;
    },

    /** Adds a message to a chat the caller has already loaded for this user. */
    async addMessage(
      chatId: string,
      message: Pick<MessageDto, "role" | "content" | "citations" | "noAnswer">,
    ): Promise<string> {
      const { rows } = await pool.query<{ id: string }>(
        `insert into messages (chat_id, role, content, citations, no_answer)
         values ($1, $2, $3, $4, $5) returning id`,
        [chatId, message.role, message.content, JSON.stringify(message.citations), message.noAnswer],
      );
      // The first question becomes the chat's title.
      await pool.query(
        `update chats set updated_at = now(),
           title = case when title = $2 and $3 = 'user' then left($4, $5) else title end
         where id = $1`,
        [chatId, DEFAULT_CHAT_TITLE, message.role, message.content, TITLE_MAX_LENGTH],
      );
      return rows[0]!.id;
    },
  };
}

export type ChatRepository = ReturnType<typeof createChatRepository>;
