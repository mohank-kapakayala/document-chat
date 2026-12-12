import { randomUUID } from "node:crypto";
import type { AnswerModel } from "../chat/answer.ts";
import {
  DEFAULT_CHAT_TITLE,
  markSupersededCitations,
  REMOVED_ANSWER_TEXT,
  TITLE_MAX_LENGTH,
  type ChatDto,
  type ChatRepository,
  type CitationDto,
  type MessageDto,
} from "../chat/repository.ts";
import type { RetrievedChunk, Retriever } from "../chat/retrieve.ts";
import type { DocumentDto, DocumentRepository, DocumentVersionDto } from "../documents/repository.ts";
import type { Embedder } from "../ingestion/embed.ts";
import type { SupportedMimeType } from "../ingestion/extract.ts";
import { failureReason, GENERIC_FAILURE, indexDocument, type IngestionWorker } from "../ingestion/worker.ts";
import type { DocChatDeps } from "../app.ts";

/*
 * In-memory storage for documents, chunks and chats, used when DATABASE_URL is not set.
 * Same semantics and ownership rules as the Postgres repositories (every lookup is by
 * user id; another user's id behaves as "not found"), but everything is lost on restart.
 * Never used in production: loadConfig requires DATABASE_URL there.
 */

interface StoredDocument {
  id: string;
  userId: string;
  name: string;
  mimeType: SupportedMimeType;
  activeVersionId: string | null;
  updatedAt: Date;
}

interface StoredVersion {
  id: string;
  documentId: string;
  userId: string;
  versionNumber: number;
  status: DocumentVersionDto["status"];
  progress: number;
  failureReason: string | null;
  sizeBytes: number;
  pageCount: number | null;
  containsInstructions: boolean;
  createdAt: Date;
  /** Original bytes, dropped once indexed. */
  file: Buffer | null;
}

interface StoredChunk {
  id: string;
  userId: string;
  documentId: string;
  versionId: string;
  page: number | null;
  content: string;
  embedding: number[];
}

interface StoredChat {
  id: string;
  userId: string;
  title: string;
  scopeDocumentIds: string[];
  updatedAt: Date;
  messages: MessageDto[];
}

function dot(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i]! * b[i]!;
  return sum;
}

/** Everything the store holds, in a JSON-safe shape (dates as ISO strings, bytes as base64). */
export interface MemoryDocChatState {
  documents: (Omit<StoredDocument, "updatedAt"> & { updatedAt: string })[];
  versions: (Omit<StoredVersion, "createdAt" | "file"> & { createdAt: string; file: string | null })[];
  chunks: StoredChunk[];
  chats: (Omit<StoredChat, "updatedAt"> & { updatedAt: string })[];
}

export interface MemoryDocChat extends DocChatDeps {
  state: {
    export(): MemoryDocChatState;
    /** Replaces everything. Call before serving requests, then worker.resumePending(). */
    import(snapshot: MemoryDocChatState): void;
  };
}

export function createMemoryDocChat(embedder: Embedder, answerModel: AnswerModel): MemoryDocChat {
  const documents = new Map<string, StoredDocument>();
  const versions = new Map<string, StoredVersion>();
  let chunks: StoredChunk[] = [];
  const chats = new Map<string, StoredChat>();

  const ownedDocument = (userId: string, documentId: string) => {
    const document = documents.get(documentId);
    return document && document.userId === userId ? document : undefined;
  };

  const versionDto = (v: StoredVersion): DocumentVersionDto => ({
    id: v.id,
    versionNumber: v.versionNumber,
    status: v.status,
    progress: v.progress,
    failureReason: v.failureReason,
    sizeBytes: v.sizeBytes,
    pageCount: v.pageCount,
    canRetry: v.status === "failed" && v.file !== null && v.failureReason === GENERIC_FAILURE,
    containsInstructions: v.containsInstructions,
    createdAt: v.createdAt.toISOString(),
  });

  const versionsOf = (documentId: string) =>
    [...versions.values()]
      .filter((v) => v.documentId === documentId)
      .sort((a, b) => a.versionNumber - b.versionNumber);

  const documentDto = (d: StoredDocument): DocumentDto => {
    const list = versionsOf(d.id).map(versionDto);
    return {
      id: d.id,
      name: d.name,
      mimeType: d.mimeType,
      activeVersionId: d.activeVersionId,
      latestVersion: list.at(-1)!,
      versions: list,
      updatedAt: d.updatedAt.toISOString(),
    };
  };

  /* ------------------------------ documents ------------------------------ */

  const documentRepo: DocumentRepository = {
    async list(userId) {
      return [...documents.values()]
        .filter((d) => d.userId === userId)
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
        .map(documentDto);
    },

    async get(userId, documentId) {
      const document = ownedDocument(userId, documentId);
      return document ? documentDto(document) : null;
    },

    async addVersion({ userId, documentId, name, mimeType, file }) {
      let document: StoredDocument | undefined;
      if (documentId) {
        document = ownedDocument(userId, documentId);
        if (!document) return null;
      } else {
        document = {
          id: randomUUID(),
          userId,
          name,
          mimeType: mimeType as SupportedMimeType,
          activeVersionId: null,
          updatedAt: new Date(),
        };
        documents.set(document.id, document);
      }
      const version: StoredVersion = {
        id: randomUUID(),
        documentId: document.id,
        userId,
        versionNumber: (versionsOf(document.id).at(-1)?.versionNumber ?? 0) + 1,
        status: "queued",
        progress: 0,
        failureReason: null,
        sizeBytes: file.length,
        pageCount: null,
        containsInstructions: false,
        createdAt: new Date(),
        file,
      };
      versions.set(version.id, version);
      document.updatedAt = new Date();
      return { document: documentDto(document), versionId: version.id };
    },

    async requeueFailed(userId, documentId) {
      if (!ownedDocument(userId, documentId)) return null;
      const latest = versionsOf(documentId).at(-1);
      if (!latest || latest.status !== "failed" || !latest.file || latest.failureReason !== GENERIC_FAILURE) {
        return null; // Deterministic failures (scanned, damaged, too long) would fail again.
      }
      Object.assign(latest, { status: "queued", progress: 0, failureReason: null });
      return latest.id;
    },

    async remove(userId, documentId) {
      if (!ownedDocument(userId, documentId)) return false;
      documents.delete(documentId);
      for (const v of versionsOf(documentId)) versions.delete(v.id);
      chunks = chunks.filter((c) => c.documentId !== documentId);
      for (const chat of chats.values()) {
        if (chat.userId !== userId) continue;
        chat.scopeDocumentIds = chat.scopeDocumentIds.filter((id) => id !== documentId);
        for (const message of chat.messages) {
          if (!message.citations.some((c) => c.documentId === documentId)) continue;
          // The answer's text came from the deleted document: remove it, not just the snippet.
          message.content = REMOVED_ANSWER_TEXT;
          message.citations = message.citations.map((c) =>
            c.documentId === documentId ? { ...c, snippet: "", status: "deleted" } : c,
          );
        }
      }
      return true;
    },
  };

  /* ------------------------------ ingestion ------------------------------ */

  const queue: string[] = [];
  let running = false;

  async function processVersion(versionId: string) {
    const version = versions.get(versionId);
    if (!version || version.status === "ready" || !version.file) return;
    const document = documents.get(version.documentId);
    if (!document) return;

    // Never moves a version out of a final state.
    const setStage = (status: DocumentVersionDto["status"], progress: number) => {
      if (version.status === "ready" || version.status === "failed") return;
      version.status = status;
      version.progress = progress;
    };
    const indexed = await indexDocument(version.file, document.mimeType, embedder, setStage);
    if (!versions.has(version.id)) return; // Deleted while indexing.

    Object.assign(version, {
      status: "ready",
      progress: 100,
      pageCount: indexed.pageCount,
      containsInstructions: indexed.containsInstructions,
      file: null,
    });
    const active = document.activeVersionId ? versions.get(document.activeVersionId) : undefined;
    if (active && active.versionNumber >= version.versionNumber) return; // A newer version won.

    document.activeVersionId = version.id;
    document.updatedAt = new Date();
    // Only the active version's chunks exist, so stale text can never be retrieved.
    chunks = chunks.filter((c) => c.documentId !== document.id);
    indexed.chunks.forEach((chunk, i) => {
      chunks.push({
        id: randomUUID(),
        userId: version.userId,
        documentId: document.id,
        versionId: version.id,
        page: chunk.page,
        content: chunk.content,
        embedding: indexed.vectors[i]!,
      });
    });
    for (const older of versionsOf(document.id)) {
      if (older.versionNumber < version.versionNumber && older.status === "failed") older.file = null;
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
          const version = versions.get(versionId);
          if (version) Object.assign(version, { status: "failed", failureReason: failureReason(versionId, err) });
        }
      }
    } finally {
      running = false;
    }
  }

  const worker: IngestionWorker = {
    enqueue(versionId) {
      queue.push(versionId);
      void drain();
    },
    // Versions a previous process left unfinished (only possible after a snapshot import).
    async resumePending() {
      let count = 0;
      for (const version of versions.values()) {
        if (["queued", "parsing", "embedding"].includes(version.status) && version.file) {
          Object.assign(version, { status: "queued", progress: 0 });
          queue.push(version.id);
          count++;
        }
      }
      void drain();
      return count;
    },
  };

  /* ------------------------------ retrieval ------------------------------ */

  // Embeddings are normalized, so the dot product is the cosine similarity.
  const retrieve: Retriever = async ({ userId, question, scopeDocumentIds, limit, minSimilarity }) => {
    const query = await embedder.embedQuery(question);
    const scope = new Set(scopeDocumentIds);
    const results: RetrievedChunk[] = [];
    for (const chunk of chunks) {
      if (chunk.userId !== userId) continue;
      if (scope.size > 0 && !scope.has(chunk.documentId)) continue;
      const document = ownedDocument(userId, chunk.documentId);
      if (!document || document.activeVersionId !== chunk.versionId) continue;
      results.push({
        chunkId: chunk.id,
        documentId: chunk.documentId,
        versionId: chunk.versionId,
        versionNumber: versions.get(chunk.versionId)!.versionNumber,
        documentName: document.name,
        page: chunk.page,
        content: chunk.content,
        similarity: dot(query, chunk.embedding),
      });
    }
    return results
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, limit)
      .filter((chunk) => chunk.similarity >= minSimilarity);
  };

  /* -------------------------------- chats -------------------------------- */

  const ownedChat = (userId: string, chatId: string) => {
    const chat = chats.get(chatId);
    return chat && chat.userId === userId ? chat : undefined;
  };
  const ownedDocumentIds = (userId: string, ids: string[]) =>
    ids.filter((id) => ownedDocument(userId, id));
  const chatDto = (chat: StoredChat): ChatDto => ({
    id: chat.id,
    title: chat.title,
    updatedAt: chat.updatedAt.toISOString(),
    scopeDocumentIds: [...chat.scopeDocumentIds],
    messages: markSupersededCitations(
      chat.messages,
      new Map([...documents.values()].filter((d) => d.userId === chat.userId).map((d) => [d.id, d.activeVersionId])),
    ),
  });

  const chatRepo: ChatRepository = {
    async get(userId, chatId) {
      const chat = ownedChat(userId, chatId);
      return chat ? chatDto(chat) : null;
    },

    async list(userId) {
      return [...chats.values()]
        .filter((c) => c.userId === userId)
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
        .map((c) => ({ id: c.id, title: c.title, updatedAt: c.updatedAt.toISOString() }));
    },

    async create(userId, scopeDocumentIds) {
      const chat: StoredChat = {
        id: randomUUID(),
        userId,
        title: DEFAULT_CHAT_TITLE,
        scopeDocumentIds: ownedDocumentIds(userId, scopeDocumentIds),
        updatedAt: new Date(),
        messages: [],
      };
      chats.set(chat.id, chat);
      return chatDto(chat);
    },

    async updateScope(userId, chatId, scopeDocumentIds) {
      const chat = ownedChat(userId, chatId);
      if (!chat) return null;
      chat.scopeDocumentIds = ownedDocumentIds(userId, scopeDocumentIds);
      return chatDto(chat);
    },

    async remove(userId, chatId) {
      return ownedChat(userId, chatId) ? chats.delete(chatId) : false;
    },

    async addMessage(chatId, message) {
      const chat = chats.get(chatId);
      if (!chat) throw new Error("Chat not found");
      const stored: MessageDto = {
        id: randomUUID(),
        role: message.role,
        content: message.content,
        citations: message.citations.map((c: CitationDto) => ({ ...c })),
        noAnswer: message.noAnswer,
        createdAt: new Date().toISOString(),
      };
      chat.messages.push(stored);
      chat.updatedAt = new Date();
      // The first question becomes the chat's title.
      if (chat.title === DEFAULT_CHAT_TITLE && message.role === "user") {
        chat.title = message.content.slice(0, TITLE_MAX_LENGTH);
      }
      return stored.id;
    },
  };

  const state: MemoryDocChat["state"] = {
    export() {
      return {
        documents: [...documents.values()].map((d) => ({ ...d, updatedAt: d.updatedAt.toISOString() })),
        versions: [...versions.values()].map((v) => ({
          ...v,
          createdAt: v.createdAt.toISOString(),
          file: v.file ? v.file.toString("base64") : null,
        })),
        chunks: [...chunks],
        chats: [...chats.values()].map((c) => ({ ...c, updatedAt: c.updatedAt.toISOString() })),
      };
    },
    import(snapshot) {
      documents.clear();
      versions.clear();
      chats.clear();
      for (const d of snapshot.documents) documents.set(d.id, { ...d, updatedAt: new Date(d.updatedAt) });
      for (const v of snapshot.versions) {
        versions.set(v.id, {
          ...v,
          containsInstructions: v.containsInstructions ?? false, // absent in older snapshots
          createdAt: new Date(v.createdAt),
          file: v.file ? Buffer.from(v.file, "base64") : null,
        });
      }
      chunks = [...snapshot.chunks];
      for (const c of snapshot.chats) chats.set(c.id, { ...c, updatedAt: new Date(c.updatedAt) });
    },
  };

  // Account deletion: everything this user owns goes. Queued versions are skipped by the
  // worker once their row is gone.
  async function removeUserData(userId: string) {
    for (const [id, d] of documents) if (d.userId === userId) documents.delete(id);
    for (const [id, v] of versions) if (v.userId === userId) versions.delete(id);
    chunks = chunks.filter((c) => c.userId !== userId);
    for (const [id, c] of chats) if (c.userId === userId) chats.delete(id);
  }

  return { documentRepo, chatRepo, worker, retrieve, answerModel, state, removeUserData };
}
