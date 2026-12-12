/**
 * Chat HTTP flow over the in-memory store with a fake answer model (no network, no API key).
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import request from "supertest";
import { createApp } from "../src/app.ts";
import { createMemoryAuthRepository } from "../src/auth/memory-repository.ts";
import { AnswerRateLimitedError, type AnswerModel } from "../src/chat/answer.ts";
import type { AppConfig } from "../src/config.ts";
import type { Embedder } from "../src/ingestion/embed.ts";
import { createMemoryDocChat } from "../src/memory/store.ts";

const ORIGIN = "http://localhost:3000";
const config: AppConfig = {
  nodeEnv: "test",
  port: 0,
  databaseUrl: null,
  memorySnapshotFile: null,
  allowedOrigins: [ORIGIN],
  sessionTtlMs: 60_000,
  cookieSecure: false,
  trustProxy: "loopback",
  rateLimit: false,
  answerProvider: "gemini",
  answerModel: "unused",
  geminiApiKey: undefined,
  uploadMaxBytes: 1024 * 1024,
  retrievalMinSimilarity: 0.5,
};

// Every text embeds to the same vector, so retrieval always finds the chunk.
const embedder: Embedder = {
  embedPassages: async (texts) => texts.map(() => [1, 0, 0]),
  embedQuery: async () => [1, 0, 0],
};

/** Fails the first call with a rate limit, then answers citing the first chunk. */
function flakyModel(): AnswerModel {
  let calls = 0;
  return {
    async *answer({ chunks }) {
      calls++;
      if (calls === 1) throw new AnswerRateLimitedError();
      const chunk = chunks[0]!;
      yield { type: "text", text: "Five years. [1]" };
      yield {
        type: "done",
        noAnswer: false,
        content: "Five years. [1]",
        citations: [
          {
            index: 1,
            chunkId: chunk.chunkId,
            documentId: chunk.documentId,
            versionId: chunk.versionId,
            versionNumber: chunk.versionNumber,
            documentName: chunk.documentName,
            page: chunk.page,
            snippet: chunk.content,
            highlight: null,
            status: "active",
          },
        ],
      };
    },
  };
}

async function signedInAgent() {
  const app = createApp({
    config,
    authRepo: createMemoryAuthRepository().repo,
    docChat: createMemoryDocChat(embedder, flakyModel()),
  });
  const agent = request.agent(app);
  await agent
    .post("/api/auth/signup")
    .set("Origin", ORIGIN)
    .send({ name: "Test User", email: "test.user@example.com", password: "synthetic-pass-123" })
    .expect(201);
  return agent;
}

async function uploadAndWait(agent: ReturnType<typeof request.agent>, text: string) {
  const { body: document } = await agent
    .post("/api/documents")
    .set("Origin", ORIGIN)
    .attach("file", Buffer.from(text), "lease.txt")
    .expect(201);
  for (let i = 0; i < 100; i++) {
    const { body } = await agent.get(`/api/documents/${document.id}`).expect(200);
    if (body.latestVersion.status === "ready") return document.id as string;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error("not ready");
}

const ask = (agent: ReturnType<typeof request.agent>, chatId: string, content: string) =>
  agent.post(`/api/chats/${chatId}/messages`).set("Origin", ORIGIN).send({ content }).expect(200);

describe("chat routes", () => {
  it("retrying a failed question reuses it instead of saving it twice", async () => {
    const agent = await signedInAgent();
    await uploadAndWait(agent, "The lease is five years.");
    const { body: chat } = await agent.post("/api/chats").set("Origin", ORIGIN).send({}).expect(201);

    const failed = await ask(agent, chat.id, "How long is the lease?");
    assert.match(failed.text, /event: error/);
    assert.match(failed.text, /usage limit/);

    const retried = await ask(agent, chat.id, "How long is the lease?");
    assert.match(retried.text, /event: citations/);

    const { body: reloaded } = await agent.get(`/api/chats/${chat.id}`).expect(200);
    assert.deepEqual(
      reloaded.messages.map((m: { role: string; content: string }) => [m.role, m.content]),
      [
        ["user", "How long is the lease?"],
        ["assistant", "Five years. [1]"],
      ],
    );
  });

  it("removes an answer's text from the chat when its document is deleted", async () => {
    const agent = await signedInAgent();
    const documentId = await uploadAndWait(agent, "Code name ZEBRA-TANGO-77 runs five years.");
    const { body: chat } = await agent.post("/api/chats").set("Origin", ORIGIN).send({}).expect(201);
    await ask(agent, chat.id, "q1"); // fails (rate limited)
    await ask(agent, chat.id, "q1"); // answered, citing the document

    await agent.delete(`/api/documents/${documentId}`).set("Origin", ORIGIN).expect(204);
    const { body: reloaded } = await agent.get(`/api/chats/${chat.id}`).expect(200);
    assert.ok(!JSON.stringify(reloaded).includes("ZEBRA-TANGO-77"));
    assert.ok(!JSON.stringify(reloaded).includes("Five years"));
    assert.equal(reloaded.messages[1].citations[0].status, "deleted");
  });

  it("deletes an account and everything in it, only with the right password", async () => {
    const docChat = createMemoryDocChat(embedder, flakyModel());
    const app = createApp({ config, authRepo: createMemoryAuthRepository().repo, docChat });
    const agent = request.agent(app);
    const credentials = { email: "leaver@example.com", password: "synthetic-pass-123" };
    await agent.post("/api/auth/signup").set("Origin", ORIGIN).send({ name: "Leaver", ...credentials }).expect(201);
    await uploadAndWait(agent, "Private notes.");
    await agent.post("/api/chats").set("Origin", ORIGIN).send({}).expect(201);

    const wrong = await agent.delete("/api/auth/account").set("Origin", ORIGIN).send({ password: "not-my-password" }).expect(403);
    assert.equal(wrong.body.error.code, "invalid_password");
    await agent.get("/api/auth/me").expect(200);

    await agent.delete("/api/auth/account").set("Origin", ORIGIN).send({ password: credentials.password }).expect(204);
    await agent.get("/api/auth/me").expect(401);
    await request(app).post("/api/auth/login").set("Origin", ORIGIN).send(credentials).expect(401);
    const left = docChat.state.export();
    assert.deepEqual([left.documents.length, left.versions.length, left.chunks.length, left.chats.length], [0, 0, 0, 0]);
  });
});
