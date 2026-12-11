// STATIC FRONTEND DATA LAYER: no network calls.
//
// An in-memory stand-in for the Express API, persisted to sessionStorage so a
// reload keeps state for this tab. Every function has the same shape the HTTP
// client will have, so wiring the real backend later means swapping this
// module's implementation, not touching components.
//
// Auth is real (see api/auth.ts): the Express API owns the session and the app
// shell only renders for a signed-in user. Documents and chats are still served
// from here until their API endpoints exist.
//
// Contains synthetic sample data only.
import {
  API_ERROR_CODE,
  CITATION_STATUS,
  DEFAULT_ERROR_MESSAGES,
  HTTP_STATUS,
  INGESTION_STATUS,
  MESSAGE_ROLE,
  UPLOAD_LIMITS,
} from '@/constants';
import type { Chat, ChatSummary, Citation, Message, StreamEvent } from '@/types/chat';
import type { DocumentItem, DocumentVersion, UploadDocumentRequest } from '@/types/document';
import { ApiError } from '@/utils/errors';

/* --------------------------------- state --------------------------------- */

interface StoredVersion extends Omit<DocumentVersion, 'status' | 'progress' | 'failureReason'> {
  willFail: boolean;
}

interface StoredDocument {
  id: string;
  name: string;
  mimeType: string;
  versions: StoredVersion[];
}

interface State {
  documents: StoredDocument[];
  chats: Chat[];
}

const STORAGE_KEY = 'docchat-static-state';
const DEFAULT_CHAT_TITLE = 'New chat';
const CHAT_TITLE_MAX_LENGTH = 60;
const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });

let state: State | null = null;

function getState(): State {
  if (state) return state;
  try {
    state = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null');
  } catch {
    state = null;
  }
  if (!state) {
    state = { documents: [], chats: [] };
    seed();
    save();
  }
  return state;
}

function save() {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(getState()));
}

const notFound = (resource: string) =>
  new ApiError(
    HTTP_STATUS.NOT_FOUND,
    API_ERROR_CODE.NOT_FOUND,
    DEFAULT_ERROR_MESSAGES.notFound(resource),
  );

/* ------------------------ ingestion simulation ------------------------ */
// Status is a pure function of elapsed time, so it survives reloads.

const STAGE_END_MS = { queued: 1500, parsing: 5000, embedding: 9000 } as const;

function stageOf(
  version: StoredVersion,
): Pick<DocumentVersion, 'status' | 'progress' | 'failureReason'> {
  const elapsed = Date.now() - new Date(version.createdAt).getTime();
  if (elapsed < STAGE_END_MS.queued) {
    return { status: INGESTION_STATUS.QUEUED, progress: 0, failureReason: null };
  }
  if (elapsed < STAGE_END_MS.parsing) {
    const fraction = (elapsed - STAGE_END_MS.queued) / (STAGE_END_MS.parsing - STAGE_END_MS.queued);
    return {
      status: INGESTION_STATUS.PARSING,
      progress: Math.round(fraction * 100),
      failureReason: null,
    };
  }
  if (version.willFail) {
    return {
      status: INGESTION_STATUS.FAILED,
      progress: 0,
      failureReason:
        "No extractable text found. This looks like a scanned document; OCR isn't supported yet.",
    };
  }
  if (elapsed < STAGE_END_MS.embedding) {
    const fraction =
      (elapsed - STAGE_END_MS.parsing) / (STAGE_END_MS.embedding - STAGE_END_MS.parsing);
    return {
      status: INGESTION_STATUS.EMBEDDING,
      progress: Math.round(fraction * 100),
      failureReason: null,
    };
  }
  return { status: INGESTION_STATUS.READY, progress: 100, failureReason: null };
}

const stripExtension = (name: string) => name.replace(/\.[^.]+$/, '');

function materialize(document: StoredDocument): DocumentItem {
  const versions: DocumentVersion[] = document.versions
    .map(({ willFail: _willFail, ...rest }, index) => ({
      ...rest,
      ...stageOf(document.versions[index]),
    }))
    .sort((a, b) => b.versionNumber - a.versionNumber);

  // Active = newest READY version: a processing upload never displaces a working one.
  const active = versions.find((version) => version.status === INGESTION_STATUS.READY) ?? null;
  const latest = versions[0];
  const title = stripExtension(document.name);

  return {
    id: document.id,
    name: document.name,
    mimeType: document.mimeType,
    activeVersionId: active?.id ?? null,
    latestVersion: latest,
    versions,
    summary: active
      ? `${title} (v${active.versionNumber}) covers ${active.pageCount} pages${
          active.tableCount ? ` including ${active.tableCount} tables` : ''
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

function message(role: Message['role'], content: string, createdAt = now()): Message {
  return { id: uid(), role, content, citations: [], noAnswer: false, createdAt };
}

/* ------------------------------ sample data ------------------------------ */

function seed() {
  const currentState = getState();
  const lease: StoredDocument = {
    id: uid(),
    name: 'Office_Lease_2025.pdf',
    mimeType: 'application/pdf',
    versions: [
      newVersion({ name: 'Office_Lease_2025.pdf', size: 1_900_000 }, 1, ago(9 * DAY_MS)),
      newVersion({ name: 'Office_Lease_2025.pdf', size: 2_100_000 }, 2, ago(2 * DAY_MS)),
    ],
  };
  const handbook: StoredDocument = {
    id: uid(),
    name: 'Employee_Handbook.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    versions: [newVersion({ name: 'Employee_Handbook.docx', size: 860_000 }, 1, ago(5 * DAY_MS))],
  };
  const scan: StoredDocument = {
    id: uid(),
    name: 'Signed_Addendum_scan.pdf',
    mimeType: 'application/pdf',
    versions: [newVersion({ name: 'Signed_Addendum_scan.pdf', size: 3_400_000 }, 1, ago(HOUR_MS))],
  };
  currentState.documents = [lease, handbook, scan];

  const leaseVersion2 = materialize(lease).versions[0];
  const citations: Citation[] = [
    {
      index: 1,
      chunkId: uid(),
      documentId: lease.id,
      versionId: leaseVersion2.id,
      versionNumber: 2,
      documentName: lease.name,
      page: 12,
      snippet:
        "14.2 Either party may terminate this Lease by giving the other party not less than sixty (60) days' prior written notice.",
      status: CITATION_STATUS.ACTIVE,
    },
    {
      index: 2,
      chunkId: uid(),
      documentId: lease.id,
      versionId: leaseVersion2.id,
      versionNumber: 2,
      documentName: lease.name,
      page: 13,
      snippet:
        '14.3 Notwithstanding clause 14.2, during the first twelve (12) months of the Term the notice period shall be thirty (30) days.',
      status: CITATION_STATUS.ACTIVE,
    },
  ];
  const yesterday = ago(DAY_MS);
  currentState.chats = [
    {
      id: uid(),
      title: 'What is the notice period to terminate the lease?',
      updatedAt: yesterday,
      scopeDocumentIds: [],
      messages: [
        message(MESSAGE_ROLE.USER, 'What is the notice period to terminate the lease?', yesterday),
        {
          ...message(
            MESSAGE_ROLE.ASSISTANT,
            "The notice period is **60 days' written notice** for either party [1]. During the **first 12 months** of the term it is shorter: **30 days** [2].",
            yesterday,
          ),
          citations,
        },
        message(MESSAGE_ROLE.USER, "What's the weather in the office city?", yesterday),
        {
          ...message(
            MESSAGE_ROLE.ASSISTANT,
            "I couldn't find this in your documents. None of them contain information that answers this.",
            yesterday,
          ),
          noAnswer: true,
        },
      ],
    },
  ];
}

/* ------------------------------- lifecycle ------------------------------- */

// Drops this tab's sample data. Called on login, signup and logout so nothing carries across users.
export function clearLocalData(): void {
  state = null;
  sessionStorage.removeItem(STORAGE_KEY);
}

/* ------------------------------- documents ------------------------------- */

function findDocument(id: string): StoredDocument {
  const document = getState().documents.find((stored) => stored.id === id);
  if (!document) throw notFound('Document');
  return document;
}

export const documentStore = {
  async list(): Promise<DocumentItem[]> {
    await wait(150);
    return getState()
      .documents.map(materialize)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  async get(id: string): Promise<DocumentItem> {
    await wait(100);
    return materialize(findDocument(id));
  },

  // Simulates upload progress locally. The file never leaves the browser.
  async upload({
    file,
    documentId,
    onProgress,
    signal,
  }: UploadDocumentRequest): Promise<DocumentItem> {
    if (file.size > UPLOAD_LIMITS.maxBytes) {
      throw new ApiError(
        HTTP_STATUS.PAYLOAD_TOO_LARGE,
        API_ERROR_CODE.TOO_LARGE,
        DEFAULT_ERROR_MESSAGES.fileTooLarge,
      );
    }
    for (let fraction = 0.1; fraction <= 1; fraction += 0.15) {
      await wait(120, signal);
      onProgress?.(Math.min(fraction, 1));
    }
    onProgress?.(1);

    const currentState = getState();
    let document: StoredDocument;
    if (documentId) {
      document = findDocument(documentId);
      const nextVersionNumber =
        Math.max(...document.versions.map((version) => version.versionNumber)) + 1;
      document.versions.push(newVersion(file, nextVersionNumber));
    } else {
      document = {
        id: uid(),
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        versions: [newVersion(file, 1)],
      };
      currentState.documents.push(document);
    }
    save();
    return materialize(document);
  },

  async retry(id: string): Promise<DocumentItem> {
    const document = findDocument(id);
    const latest = document.versions.at(-1)!;
    latest.createdAt = now();
    latest.willFail = false;
    save();
    return materialize(document);
  },

  // Hard delete: the document, all versions, and the text of any citation to it.
  async remove(id: string): Promise<void> {
    await wait(300);
    const currentState = getState();
    findDocument(id);
    currentState.documents = currentState.documents.filter((document) => document.id !== id);
    for (const chat of currentState.chats) {
      chat.scopeDocumentIds = chat.scopeDocumentIds.filter((documentId) => documentId !== id);
      for (const chatMessage of chat.messages) {
        chatMessage.citations = chatMessage.citations.map((citation) =>
          citation.documentId === id
            ? { ...citation, snippet: '', status: CITATION_STATUS.DELETED }
            : citation,
        );
      }
    }
    save();
  },
};

/* --------------------------------- chats --------------------------------- */

function findChat(id: string): Chat {
  const chat = getState().chats.find((stored) => stored.id === id);
  if (!chat) throw notFound('Chat');
  return chat;
}

export const chatStore = {
  async list(): Promise<ChatSummary[]> {
    await wait(100);
    return [...getState().chats]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map(({ id, title, updatedAt }) => ({ id, title, updatedAt }));
  },

  async get(id: string): Promise<Chat> {
    await wait(100);
    return structuredClone(findChat(id));
  },

  async create(scopeDocumentIds: string[]): Promise<Chat> {
    const chat: Chat = {
      id: uid(),
      title: DEFAULT_CHAT_TITLE,
      updatedAt: now(),
      scopeDocumentIds,
      messages: [],
    };
    getState().chats.push(chat);
    save();
    return structuredClone(chat);
  },

  async updateScope(id: string, scopeDocumentIds: string[]): Promise<Chat> {
    const chat = findChat(id);
    chat.scopeDocumentIds = scopeDocumentIds;
    save();
    return structuredClone(chat);
  },

  async remove(id: string): Promise<void> {
    const currentState = getState();
    currentState.chats = currentState.chats.filter((chat) => chat.id !== id);
    save();
  },

  // Yields the same event sequence the real SSE endpoint will send:
  // meta → token* → citations | no_answer → done.
  async *ask(id: string, content: string, signal: AbortSignal): AsyncGenerator<StreamEvent> {
    const chat = findChat(id);
    chat.messages.push(message(MESSAGE_ROLE.USER, content));
    if (chat.title === DEFAULT_CHAT_TITLE) chat.title = content.slice(0, CHAT_TITLE_MAX_LENGTH);
    chat.updatedAt = now();
    save();

    // Retrieval stand-in: only ACTIVE versions of ready documents in scope.
    const candidates = getState()
      .documents.filter(
        (document) =>
          chat.scopeDocumentIds.length === 0 || chat.scopeDocumentIds.includes(document.id),
      )
      .map(materialize)
      .filter((document) => document.activeVersionId);
    const unanswerable =
      candidates.length === 0 || /weather|capital of|who won|stock price/i.test(content);

    const assistant = message(MESSAGE_ROLE.ASSISTANT, '');
    let citations: Citation[] = [];
    let text: string;

    yield { event: 'meta', data: { messageId: assistant.id } };
    await wait(500, signal);

    if (unanswerable) {
      text = `I couldn't find this in your documents. ${
        candidates.length === 0
          ? 'No ready documents are in scope for this chat.'
          : 'None of them contain information that answers this.'
      }`;
      yield { event: 'no_answer', data: { reason: text } };
    } else {
      citations = candidates.slice(0, 2).map((document, index) => {
        const version = document.versions.find(
          (candidate) => candidate.id === document.activeVersionId,
        )!;
        return {
          index: index + 1,
          chunkId: uid(),
          documentId: document.id,
          versionId: version.id,
          versionNumber: version.versionNumber,
          documentName: document.name,
          page: Math.min(version.pageCount ?? 1, 3 + index * 4),
          snippet: `Sample passage from ${document.name}, version ${version.versionNumber}. In the real app this is the exact retrieved text that supports the answer.`,
          status: CITATION_STATUS.ACTIVE,
        };
      });
      text =
        'Here is what your documents say (sample answer):\n\n' +
        citations
          .map(
            (citation) =>
              `- **${citation.documentName}** covers this on page ${citation.page} [${citation.index}].`,
          )
          .join('\n') +
        '\n\nAnswers are generated only from the cited passages.';
    }

    let streamed = '';
    try {
      for (const word of text.split(/(?<=\s)/)) {
        await wait(25, signal);
        streamed += word;
        yield { event: 'token', data: { text: word } };
      }
      if (!unanswerable) yield { event: 'citations', data: citations };
      yield { event: 'done', data: {} };
    } finally {
      // Persist what was actually delivered (partial if the user pressed Stop).
      chat.messages.push({ ...assistant, content: streamed, citations, noAnswer: unanswerable });
      chat.updatedAt = now();
      save();
    }
  },
};
