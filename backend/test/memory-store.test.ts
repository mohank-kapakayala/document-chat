/**
 * The in-memory store (used when DATABASE_URL is unset) must keep the same isolation,
 * active-version and deletion guarantees as Postgres. Mirrors isolation.db.test.ts.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, it } from "node:test";
import type { AnswerModel } from "../src/chat/answer.ts";
import { EMBEDDING_DIMENSIONS, type Embedder } from "../src/ingestion/embed.ts";
import { createMemoryDocChat } from "../src/memory/store.ts";

// Deterministic fake embedder: one dimension per keyword, so similarity is predictable.
const KEYWORDS = ["lease", "salary", "holiday"];
function vectorFor(text: string): number[] {
  const vector: number[] = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
  KEYWORDS.forEach((word, i) => {
    if (text.toLowerCase().includes(word)) vector[i] = 1;
  });
  if (!vector.some((x) => x !== 0)) vector[EMBEDDING_DIMENSIONS - 1] = 1;
  const norm = Math.hypot(...vector);
  return vector.map((x) => x / norm);
}
const fakeEmbedder: Embedder = {
  embedPassages: async (texts) => texts.map(vectorFor),
  embedQuery: async (text) => vectorFor(text),
};
const unusedModel: AnswerModel = {
  answer: () => {
    throw new Error("not used");
  },
};

const alice = randomUUID();
const bob = randomUUID();

function setup() {
  const deps = createMemoryDocChat(fakeEmbedder, unusedModel);
  const { documentRepo: docs, worker, retrieve } = deps;

  async function waitForStatus(userId: string, documentId: string, versionId: string) {
    for (let i = 0; i < 100; i++) {
      const version = (await docs.get(userId, documentId))?.versions.find((v) => v.id === versionId);
      if (version && ["ready", "failed"].includes(version.status)) return version.status;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    throw new Error("ingestion did not finish");
  }

  const upload = async (userId: string, text: string, documentId?: string) => {
    const result = await docs.addVersion({
      userId,
      documentId,
      name: "lease.txt",
      mimeType: "text/plain",
      file: Buffer.from(text),
    });
    worker.enqueue(result!.versionId);
    assert.equal(await waitForStatus(userId, result!.document.id, result!.versionId), "ready");
    return result!;
  };

  const ask = (userId: string) =>
    retrieve({ userId, question: "How long is the lease?", scopeDocumentIds: [], limit: 6, minSimilarity: 0.5 });

  return { ...deps, docs, upload, ask };
}

describe("in-memory store", () => {
  it("never retrieves another user's chunks, and serves only the active version", async () => {
    const { docs, chatRepo: chats, upload, ask } = setup();

    const aliceV1 = await upload(alice, "The lease is five years. Old version.");
    await upload(bob, "Bob's lease is two years.");

    const aliceHits = await ask(alice);
    assert.ok(aliceHits.length > 0);
    assert.ok(aliceHits.every((hit) => !hit.content.includes("Bob")));
    assert.ok((await ask(bob)).every((hit) => hit.content.includes("Bob")));

    // Bob can't read, list, add a version to, or delete Alice's document.
    assert.equal(await docs.get(bob, aliceV1.document.id), null);
    assert.ok((await docs.list(bob)).every((d) => d.id !== aliceV1.document.id));
    assert.equal(
      await docs.addVersion({ userId: bob, documentId: aliceV1.document.id, name: "x.txt", mimeType: "text/plain", file: Buffer.from("x") }),
      null,
    );
    assert.equal(await docs.remove(bob, aliceV1.document.id), false);

    // Replace: once v2 is ready, only v2's text is retrievable.
    const aliceV2 = await upload(alice, "The lease is ten years. New version.", aliceV1.document.id);
    const afterReplace = await ask(alice);
    assert.ok(afterReplace.length > 0);
    assert.ok(afterReplace.every((hit) => hit.versionId === aliceV2.versionId && hit.versionNumber === 2));

    // A chat can't scope to a document its user doesn't own, and is invisible to others.
    const bobChat = await chats.create(bob, [aliceV1.document.id]);
    assert.deepEqual(bobChat.scopeDocumentIds, []);
    assert.equal(await chats.get(alice, bobChat.id), null);
    assert.equal(await chats.remove(alice, bobChat.id), false);

    // Delete removes the vectors.
    assert.equal(await docs.remove(alice, aliceV1.document.id), true);
    assert.equal((await ask(alice)).length, 0);
  });

  it("marks citations to a deleted document as deleted and drops their text", async () => {
    const { docs, chatRepo: chats } = setup();
    const created = await docs.addVersion({ userId: alice, name: "h.txt", mimeType: "text/plain", file: Buffer.from("holiday policy") });
    const chat = await chats.create(alice, [created!.document.id]);
    await chats.addMessage(chat.id, { role: "user", content: "How many holidays?", citations: [], noAnswer: false });
    await chats.addMessage(chat.id, {
      role: "assistant",
      content: "20 days [1]",
      noAnswer: false,
      citations: [
        {
          index: 1,
          chunkId: randomUUID(),
          documentId: created!.document.id,
          versionId: created!.versionId,
          versionNumber: 1,
          documentName: "h.txt",
          page: null,
          snippet: "holiday policy",
          status: "active",
        },
      ],
    });
    await docs.remove(alice, created!.document.id);
    const reloaded = await chats.get(alice, chat.id);
    assert.equal(reloaded!.title, "How many holidays?");
    assert.deepEqual(reloaded!.scopeDocumentIds, []);
    const citation = reloaded!.messages[1]!.citations[0]!;
    assert.equal(citation.status, "deleted");
    assert.equal(citation.snippet, "");
  });

  it("marks a version failed when its file can't be indexed, and allows a retry", async () => {
    const { docs, worker } = setup();
    const created = await docs.addVersion({ userId: alice, name: "bad.pdf", mimeType: "application/pdf", file: Buffer.from("%PDF-not really") });
    worker.enqueue(created!.versionId);
    let status = "queued";
    for (let i = 0; i < 100 && !["ready", "failed"].includes(status); i++) {
      await new Promise((resolve) => setTimeout(resolve, 10));
      status = (await docs.get(alice, created!.document.id))!.latestVersion.status;
    }
    assert.equal(status, "failed");
    assert.equal(await docs.requeueFailed(bob, created!.document.id), null);
    assert.equal(await docs.requeueFailed(alice, created!.document.id), created!.versionId);
  });
});
