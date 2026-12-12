import assert from "node:assert/strict";
import { mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { createMemoryAuthRepository } from "../src/auth/memory-repository.ts";
import type { AnswerModel } from "../src/chat/answer.ts";
import type { Embedder } from "../src/ingestion/embed.ts";
import { loadSnapshot, startAutosave } from "../src/memory/snapshot.ts";
import { createMemoryDocChat } from "../src/memory/store.ts";

const embedder: Embedder = {
  embedPassages: async (texts) => texts.map(() => [1, 0, 0]),
  embedQuery: async () => [1, 0, 0],
};
const model: AnswerModel = {
  answer: () => {
    throw new Error("not used");
  },
};

const dir = mkdtempSync(join(tmpdir(), "docchat-snapshot-"));
after(() => rmSync(dir, { recursive: true, force: true }));

function createStores() {
  const auth = createMemoryAuthRepository();
  const docChat = createMemoryDocChat(embedder, model);
  const source = { export: () => ({ auth: auth.state.export(), docChat: docChat.state.export() }) };
  return { auth, docChat, source };
}

async function waitUntilReady(docChat: ReturnType<typeof createStores>["docChat"], userId: string) {
  for (let i = 0; i < 100; i++) {
    const [document] = await docChat.documentRepo.list(userId);
    if (document?.latestVersion.status === "ready") return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error("not ready");
}

describe("in-memory snapshot", () => {
  it("restores users, sessions, documents, chunks and chats after a restart", async () => {
    const path = join(dir, "store.json");
    const before = createStores();
    const user = (await before.auth.repo.createUser({ email: "a@example.com", name: "A", passwordHash: "hash" }))!;
    const tokenHash = Buffer.from("session-token-hash");
    await before.auth.repo.createSession({ tokenHash, userId: user.id, expiresAt: new Date(Date.now() + 60_000) });
    const added = await before.docChat.documentRepo.addVersion({
      userId: user.id,
      name: "notes.txt",
      mimeType: "text/plain",
      file: Buffer.from("The project deadline is in March."),
    });
    before.docChat.worker.enqueue(added!.versionId);
    await waitUntilReady(before.docChat, user.id);
    const chat = await before.docChat.chatRepo.create(user.id, [added!.document.id]);
    await before.docChat.chatRepo.addMessage(chat.id, { role: "user", content: "When is the deadline?", citations: [], noAnswer: false });

    const saver = startAutosave(path, before.source);
    saver.flush();
    saver.stop();
    assert.equal(statSync(path).mode & 0o777, 0o600, "snapshot must be owner-only");

    // "Restart": fresh stores, loaded from the file.
    const after = createStores();
    const snapshot = loadSnapshot(path)!;
    after.auth.state.import(snapshot.auth);
    after.docChat.state.import(snapshot.docChat);

    assert.equal((await after.auth.repo.findUserByEmail("A@example.com"))?.id, user.id);
    assert.equal((await after.auth.repo.findSessionUser(tokenHash, new Date()))?.id, user.id);
    const [document] = await after.docChat.documentRepo.list(user.id);
    assert.equal(document?.latestVersion.status, "ready");
    const hits = await after.docChat.retrieve({ userId: user.id, question: "deadline", scopeDocumentIds: [], limit: 6, minSimilarity: 0.5 });
    assert.equal(hits.length, 1);
    assert.equal(hits[0]!.content.includes("March"), true);
    const restoredChat = await after.docChat.chatRepo.get(user.id, chat.id);
    assert.equal(restoredChat?.title, "When is the deadline?");
    assert.equal(restoredChat?.messages.length, 1);
  });

  it("re-indexes a version that was still processing when the snapshot was taken", async () => {
    const path = join(dir, "pending.json");
    const before = createStores();
    const added = await before.docChat.documentRepo.addVersion({
      userId: "u1",
      name: "a.txt",
      mimeType: "text/plain",
      file: Buffer.from("Some text to index."),
    });
    // Not enqueued: simulates a restart mid-ingestion.
    const saver = startAutosave(path, before.source);
    saver.flush();
    saver.stop();

    const after = createStores();
    const snapshot = loadSnapshot(path)!;
    after.docChat.state.import(snapshot.docChat);
    assert.equal(await after.docChat.worker.resumePending(), 1);
    await waitUntilReady(after.docChat, "u1");
    assert.equal((await after.docChat.documentRepo.get("u1", added!.document.id))?.latestVersion.status, "ready");
  });

  it("starts empty when the file is missing or corrupt", () => {
    assert.equal(loadSnapshot(join(dir, "missing.json")), null);
    const corrupt = join(dir, "corrupt.json");
    writeFileSync(corrupt, "{not json");
    assert.equal(loadSnapshot(corrupt), null);
  });
});
