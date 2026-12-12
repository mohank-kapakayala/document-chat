/**
 * Database tests for user isolation, stale-version protection and deletion.
 * Runs only when TEST_DATABASE_URL points at a migrated Postgres with pgvector
 * (use a separate test database: these tests create and delete rows).
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import pg from "pg";
import { createChatRepository } from "../src/chat/repository.ts";
import { retrieveChunks } from "../src/chat/retrieve.ts";
import { createDocumentRepository } from "../src/documents/repository.ts";
import { EMBEDDING_DIMENSIONS, type Embedder } from "../src/ingestion/embed.ts";
import { createIngestionWorker } from "../src/ingestion/worker.ts";

const url = process.env.TEST_DATABASE_URL;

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

async function waitForStatus(pool: pg.Pool, versionId: string) {
  for (let i = 0; i < 100; i++) {
    const { rows } = await pool.query<{ status: string }>(
      "select status from document_versions where id = $1",
      [versionId],
    );
    if (rows[0] && ["ready", "failed"].includes(rows[0].status)) return rows[0].status;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error("ingestion did not finish");
}

describe("user isolation and document lifecycle (Postgres + pgvector)", { skip: !url && "TEST_DATABASE_URL not set" }, () => {
  let pool: pg.Pool;
  let alice: string;
  let bob: string;

  before(async () => {
    pool = new pg.Pool({ connectionString: url });
    // Synthetic users only.
    const insert = (email: string) =>
      pool.query<{ id: string }>(
        "insert into users (email, name, password_hash) values ($1, 'Test', 'x') returning id",
        [email],
      );
    const suffix = crypto.randomUUID();
    alice = (await insert(`alice-${suffix}@example.com`)).rows[0]!.id;
    bob = (await insert(`bob-${suffix}@example.com`)).rows[0]!.id;
  });

  after(async () => {
    await pool.query("delete from users where id = any($1::uuid[])", [[alice, bob]]);
    await pool.end();
  });

  it("never retrieves another user's chunks, and serves only the active version", async () => {
    const docs = createDocumentRepository(pool);
    const worker = createIngestionWorker(pool, fakeEmbedder);
    const upload = async (userId: string, text: string, documentId?: string) => {
      const result = await docs.addVersion({
        userId,
        documentId,
        name: "lease.txt",
        mimeType: "text/plain",
        file: Buffer.from(text),
      });
      worker.enqueue(result!.versionId);
      assert.equal(await waitForStatus(pool, result!.versionId), "ready");
      return result!;
    };

    const aliceV1 = await upload(alice, "The lease is five years. Old version.");
    await upload(bob, "Bob's lease is two years.");

    const ask = (userId: string) =>
      retrieveChunks(pool, fakeEmbedder, {
        userId,
        question: "How long is the lease?",
        scopeDocumentIds: [],
        limit: 6,
        minSimilarity: 0.5,
      });

    const aliceHits = await ask(alice);
    assert.ok(aliceHits.length > 0);
    assert.ok(aliceHits.every((hit) => !hit.content.includes("Bob")));
    assert.ok((await ask(bob)).every((hit) => hit.content.includes("Bob")));

    // Bob can't read, add a version to, or delete Alice's document.
    assert.equal(await docs.get(bob, aliceV1.document.id), null);
    assert.equal(
      await docs.addVersion({ userId: bob, documentId: aliceV1.document.id, name: "x.txt", mimeType: "text/plain", file: Buffer.from("x") }),
      null,
    );
    assert.equal(await docs.remove(bob, aliceV1.document.id), false);

    // Replace: once v2 is ready, v1's text is gone from retrieval and from storage.
    const aliceV2 = await upload(alice, "The lease is ten years. New version.", aliceV1.document.id);
    const afterReplace = await ask(alice);
    assert.ok(afterReplace.every((hit) => hit.versionId === aliceV2.versionId));
    const { rows: stale } = await pool.query("select 1 from chunks where version_id = $1", [aliceV1.versionId]);
    assert.equal(stale.length, 0);

    // A chat can't scope to a document its user doesn't own.
    const chats = createChatRepository(pool);
    const bobChat = await chats.create(bob, [aliceV1.document.id]);
    assert.deepEqual(bobChat.scopeDocumentIds, []);
    assert.equal(await chats.get(alice, bobChat.id), null);

    // Delete removes versions and vectors.
    assert.equal(await docs.remove(alice, aliceV1.document.id), true);
    const { rows: left } = await pool.query("select 1 from chunks where document_id = $1", [aliceV1.document.id]);
    assert.equal(left.length, 0);
    assert.equal((await ask(alice)).length, 0);
  });

  it("marks citations to a deleted document as deleted and drops their text", async () => {
    const docs = createDocumentRepository(pool);
    const chats = createChatRepository(pool);
    const created = await docs.addVersion({ userId: alice, name: "h.txt", mimeType: "text/plain", file: Buffer.from("holiday policy") });
    const chat = await chats.create(alice, [created!.document.id]);
    await chats.addMessage(chat.id, {
      role: "assistant",
      content: "20 days [1]",
      noAnswer: false,
      citations: [
        {
          index: 1,
          chunkId: crypto.randomUUID(),
          documentId: created!.document.id,
          versionId: created!.versionId,
          versionNumber: 1,
          documentName: "h.txt",
          page: null,
          snippet: "holiday policy",
          highlight: null,
          status: "active",
        },
      ],
    });
    await docs.remove(alice, created!.document.id);
    const reloaded = await chats.get(alice, chat.id);
    assert.deepEqual(reloaded!.scopeDocumentIds, []);
    const citation = reloaded!.messages[0]!.citations[0]!;
    assert.equal(citation.status, "deleted");
    assert.equal(citation.snippet, "");
  });
});
