/**
 * STATIC FRONTEND DATA LAYER: no network calls.
 *
 * An in-memory stand-in for the Express API, persisted to sessionStorage so a
 * reload keeps state for this tab. Every function has the same shape the HTTP
 * client will have, so wiring the real backend later means swapping this
 * module's implementation, not touching components.
 *
 * Contains synthetic sample data only. Passwords are never stored.
 */
import {
  UPLOAD_LIMITS,
  type Chat,
  type ChatSummary,
  type Citation,
  type Credentials,
  type DocumentItem,
  type DocumentVersion,
  type Message,
  type SignupInput,
  type StreamEvent,
  type User,
} from "@/lib/contracts";
import { ApiError, notifyUnauthorized } from "@/lib/errors";

/* --------------------------------- state --------------------------------- */

interface StoredVersion extends Omit<DocumentVersion, "status" | "progress" | "failureReason"> {
  willFail: boolean;
}
interface StoredDocument {
  id: string;
  name: string;
  mimeType: string;
  versions: StoredVersion[];
}
interface State {
  user: User | null;
  documents: StoredDocument[];
  chats: Chat[];
}

const KEY = "docchat-static-state";
const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(t);
      reject(new DOMException("Aborted", "AbortError"));
    });
  });

let state: State | null = null;

function getState(): State {
  if (state) return state;
  try {
    state = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
  } catch {
    state = null;
  }
  state ??= { user: null, documents: [], chats: [] };
  return state;
}

function save() {
  sessionStorage.setItem(KEY, JSON.stringify(getState()));
}

function requireUser(): User {
  const user = getState().user;
  if (!user) {
    notifyUnauthorized();
    throw new ApiError(401, "unauthenticated", "Please sign in.");
  }
  return user;
}

const notFound = (what: string) => new ApiError(404, "not_found", `${what} not found.`);

/* ------------------------ ingestion simulation ------------------------ */
// Status is a pure function of elapsed time, so it survives reloads.

const STAGES = { queued: 1500, parsing: 5000, embedding: 9000 } as const;

function stageOf(v: StoredVersion): Pick<DocumentVersion, "status" | "progress" | "failureReason"> {
  const elapsed = Date.now() - new Date(v.createdAt).getTime();
  if (elapsed < STAGES.queued) return { status: "queued", progress: 0, failureReason: null };
  if (elapsed < STAGES.parsing) {
    const p = (elapsed - STAGES.queued) / (STAGES.parsing - STAGES.queued);
    return { status: "parsing", progress: Math.round(p * 100), failureReason: null };
  }
  if (v.willFail) {
    return {
      status: "failed",
      progress: 0,
      failureReason:
        "No extractable text found. This looks like a scanned document; OCR isn't supported yet.",
    };
  }
  if (elapsed < STAGES.embedding) {
    const p = (elapsed - STAGES.parsing) / (STAGES.embedding - STAGES.parsing);
    return { status: "embedding", progress: Math.round(p * 100), failureReason: null };
  }
  return { status: "ready", progress: 100, failureReason: null };
}

const stripExt = (name: string) => name.replace(/\.[^.]+$/, "");

function materialize(d: StoredDocument): DocumentItem {
  const versions: DocumentVersion[] = d.versions
    .map(({ willFail: _willFail, ...rest }, i) => ({ ...rest, ...stageOf(d.versions[i]) }))
    .sort((a, b) => b.versionNumber - a.versionNumber);

  // Active = newest READY version: a processing upload never displaces a working one.
  const active = versions.find((v) => v.status === "ready") ?? null;
  const latest = versions[0];
  const title = stripExt(d.name);

  return {
    id: d.id,
    name: d.name,
    mimeType: d.mimeType,
    activeVersionId: active?.id ?? null,
    latestVersion: latest,
    versions,
    summary: active
      ? `${title} (v${active.versionNumber}) covers ${active.pageCount} pages${
          active.tableCount ? ` including ${active.tableCount} tables` : ""
        }. This is sample text; the real summary is generated from the document when it's processed.`
      : null,
    suggestedQuestions: active
      ? [
          `What are the key obligations in ${title}?`,
          `Summarize the main figures in ${title}`,
          `What deadlines or dates does ${title} mention?`,
        ]
      : [],
    updatedAt: latest.createdAt,
  };
}

function newVersion(
  file: { name: string; size: number },
  versionNumber: number,
  createdAt = now(),
): StoredVersion {
  return {
    id: uid(),
    versionNumber,
    sizeBytes: file.size,
    pageCount: Math.max(1, Math.round(file.size / 40_000)),
    tableCount: Math.round(file.size / 400_000),
    createdAt,
    willFail: /scan/i.test(file.name),
  };
}

/* ------------------------------ sample data ------------------------------ */

function seed() {
  const s = getState();
  const lease: StoredDocument = {
    id: uid(),
    name: "Office_Lease_2025.pdf",
    mimeType: "application/pdf",
    versions: [
      newVersion({ name: "Office_Lease_2025.pdf", size: 1_900_000 }, 1, ago(9 * 86_400_000)),
      newVersion({ name: "Office_Lease_2025.pdf", size: 2_100_000 }, 2, ago(2 * 86_400_000)),
    ],
  };
  const handbook: StoredDocument = {
    id: uid(),
    name: "Employee_Handbook.docx",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    versions: [newVersion({ name: "Employee_Handbook.docx", size: 860_000 }, 1, ago(5 * 86_400_000))],
  };
  const scan: StoredDocument = {
    id: uid(),
    name: "Signed_Addendum_scan.pdf",
    mimeType: "application/pdf",
    versions: [newVersion({ name: "Signed_Addendum_scan.pdf", size: 3_400_000 }, 1, ago(3_600_000))],
  };
  s.documents = [lease, handbook, scan];

  const leaseDoc = materialize(lease);
  const v2 = leaseDoc.versions[0];
  const citations: Citation[] = [
    {
      index: 1,
      chunkId: uid(),
      documentId: lease.id,
      versionId: v2.id,
      versionNumber: 2,
      documentName: lease.name,
      page: 12,
      snippet:
        "14.2 Either party may terminate this Lease by giving the other party not less than sixty (60) days' prior written notice.",
      status: "active",
    },
    {
      index: 2,
      chunkId: uid(),
      documentId: lease.id,
      versionId: v2.id,
      versionNumber: 2,
      documentName: lease.name,
      page: 13,
      snippet:
        "14.3 Notwithstanding clause 14.2, during the first twelve (12) months of the Term the notice period shall be thirty (30) days.",
      status: "active",
    },
  ];
  const t = ago(86_400_000);
  s.chats = [
    {
      id: uid(),
      title: "What is the notice period to terminate the lease?",
      updatedAt: t,
      scopeDocumentIds: [],
      messages: [
        msg("user", "What is the notice period to terminate the lease?", t),
        {
          ...msg(
            "assistant",
            "The notice period is **60 days' written notice** for either party [1]. During the **first 12 months** of the term it is shorter: **30 days** [2].",
            t,
          ),
          citations,
        },
        msg("user", "What's the weather in the office city?", t),
        {
          ...msg(
            "assistant",
            "I couldn't find this in your documents. None of them contain information that answers this.",
            t,
          ),
          noAnswer: true,
        },
      ],
    },
  ];
}

function msg(role: Message["role"], content: string, createdAt = now()): Message {
  return { id: uid(), role, content, citations: [], noAnswer: false, createdAt };
}

/* --------------------------------- auth --------------------------------- */

export const authStore = {
  async me(): Promise<User> {
    await wait(150);
    return requireUser();
  },

  /** Static demo: any well-formed credentials sign in. Nothing is verified or stored. */
  async login({ email }: Credentials): Promise<User> {
    await wait(400);
    const s = getState();
    const name = email.split("@")[0].replace(/[._-]+/g, " ");
    s.user = { id: uid(), email: email.trim().toLowerCase(), name: name || "You" };
    if (s.documents.length === 0) seed();
    save();
    return s.user;
  },

  async signup({ name, email }: SignupInput): Promise<User> {
    await wait(400);
    const s = getState();
    s.user = { id: uid(), email: email.trim().toLowerCase(), name: name.trim() };
    if (s.documents.length === 0) seed();
    save();
    return s.user;
  },

  async logout(): Promise<void> {
    sessionStorage.removeItem(KEY);
    state = null;
  },
};

/* ------------------------------- documents ------------------------------- */

export const documentStore = {
  async list(): Promise<DocumentItem[]> {
    requireUser();
    await wait(150);
    return getState()
      .documents.map(materialize)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  async get(id: string): Promise<DocumentItem> {
    requireUser();
    await wait(100);
    const doc = getState().documents.find((d) => d.id === id);
    if (!doc) throw notFound("Document");
    return materialize(doc);
  },

  /** Simulates upload progress locally. The file never leaves the browser. */
  async upload({
    file,
    documentId,
    onProgress,
    signal,
  }: {
    file: File;
    documentId?: string;
    onProgress?: (fraction: number) => void;
    signal?: AbortSignal;
  }): Promise<DocumentItem> {
    requireUser();
    if (file.size > UPLOAD_LIMITS.maxBytes) {
      throw new ApiError(413, "too_large", "This file is larger than 50 MB.");
    }
    for (let p = 0.1; p <= 1; p += 0.15) {
      await wait(120, signal);
      onProgress?.(Math.min(p, 1));
    }
    onProgress?.(1);

    const s = getState();
    let doc: StoredDocument;
    if (documentId) {
      const existing = s.documents.find((d) => d.id === documentId);
      if (!existing) throw notFound("Document");
      const next = Math.max(...existing.versions.map((v) => v.versionNumber)) + 1;
      existing.versions.push(newVersion(file, next));
      doc = existing;
    } else {
      doc = {
        id: uid(),
        name: file.name,
        mimeType: file.type || "application/octet-stream",
        versions: [newVersion(file, 1)],
      };
      s.documents.push(doc);
    }
    save();
    return materialize(doc);
  },

  async retry(id: string): Promise<DocumentItem> {
    requireUser();
    const doc = getState().documents.find((d) => d.id === id);
    if (!doc) throw notFound("Document");
    const latest = doc.versions.at(-1)!;
    latest.createdAt = now();
    latest.willFail = false;
    save();
    return materialize(doc);
  },

  /** Hard delete: the document, all versions, and the text of any citation to it. */
  async remove(id: string): Promise<void> {
    requireUser();
    await wait(300);
    const s = getState();
    if (!s.documents.some((d) => d.id === id)) throw notFound("Document");
    s.documents = s.documents.filter((d) => d.id !== id);
    for (const chat of s.chats) {
      chat.scopeDocumentIds = chat.scopeDocumentIds.filter((x) => x !== id);
      for (const m of chat.messages) {
        m.citations = m.citations.map((c) =>
          c.documentId === id ? { ...c, snippet: "", status: "deleted" as const } : c,
        );
      }
    }
    save();
  },
};

/* --------------------------------- chats --------------------------------- */

function findChat(id: string): Chat {
  const chat = getState().chats.find((c) => c.id === id);
  if (!chat) throw notFound("Chat");
  return chat;
}

export const chatStore = {
  async list(): Promise<ChatSummary[]> {
    requireUser();
    await wait(100);
    return [...getState().chats]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map(({ id, title, updatedAt }) => ({ id, title, updatedAt }));
  },

  async get(id: string): Promise<Chat> {
    requireUser();
    await wait(100);
    return structuredClone(findChat(id));
  },

  async create(scopeDocumentIds: string[]): Promise<Chat> {
    requireUser();
    const chat: Chat = {
      id: uid(),
      title: "New chat",
      updatedAt: now(),
      scopeDocumentIds,
      messages: [],
    };
    getState().chats.push(chat);
    save();
    return structuredClone(chat);
  },

  async updateScope(id: string, scopeDocumentIds: string[]): Promise<Chat> {
    requireUser();
    const chat = findChat(id);
    chat.scopeDocumentIds = scopeDocumentIds;
    save();
    return structuredClone(chat);
  },

  async remove(id: string): Promise<void> {
    requireUser();
    const s = getState();
    s.chats = s.chats.filter((c) => c.id !== id);
    save();
  },

  /**
   * Yields the same event sequence the real SSE endpoint will send:
   * meta → token* → citations | no_answer → done.
   */
  async *ask(id: string, content: string, signal: AbortSignal): AsyncGenerator<StreamEvent> {
    requireUser();
    const chat = findChat(id);
    chat.messages.push(msg("user", content));
    if (chat.title === "New chat") chat.title = content.slice(0, 60);
    chat.updatedAt = now();
    save();

    // Retrieval stand-in: only ACTIVE versions of ready documents in scope.
    const candidates = getState()
      .documents.filter((d) => chat.scopeDocumentIds.length === 0 || chat.scopeDocumentIds.includes(d.id))
      .map(materialize)
      .filter((d) => d.activeVersionId);
    const unanswerable =
      candidates.length === 0 || /weather|capital of|who won|stock price/i.test(content);

    const assistant = msg("assistant", "");
    let citations: Citation[] = [];
    let text: string;

    yield { event: "meta", data: { messageId: assistant.id } };
    await wait(500, signal);

    if (unanswerable) {
      text = `I couldn't find this in your documents. ${
        candidates.length === 0
          ? "No ready documents are in scope for this chat."
          : "None of them contain information that answers this."
      }`;
      yield { event: "no_answer", data: { reason: text } };
    } else {
      citations = candidates.slice(0, 2).map((d, i) => {
        const v = d.versions.find((x) => x.id === d.activeVersionId)!;
        return {
          index: i + 1,
          chunkId: uid(),
          documentId: d.id,
          versionId: v.id,
          versionNumber: v.versionNumber,
          documentName: d.name,
          page: Math.min(v.pageCount ?? 1, 3 + i * 4),
          snippet: `Sample passage from ${d.name}, version ${v.versionNumber}. In the real app this is the exact retrieved text that supports the answer.`,
          status: "active" as const,
        };
      });
      text =
        "Here is what your documents say (sample answer):\n\n" +
        citations
          .map((c) => `- **${c.documentName}** covers this on page ${c.page} [${c.index}].`)
          .join("\n") +
        "\n\nAnswers are generated only from the cited passages.";
    }

    let streamed = "";
    try {
      for (const word of text.split(/(?<=\s)/)) {
        await wait(25, signal);
        streamed += word;
        yield { event: "token", data: { text: word } };
      }
      if (!unanswerable) yield { event: "citations", data: citations };
      yield { event: "done", data: {} };
    } finally {
      // Persist what was actually delivered (partial if the user pressed Stop).
      chat.messages.push({ ...assistant, content: streamed, citations, noAnswer: unanswerable });
      chat.updatedAt = now();
      save();
    }
  },
};
