import pg from "pg";
import { createApp, type DocChatDeps } from "./app.ts";
import { createMemoryAuthRepository } from "./auth/memory-repository.ts";
import { createPgAuthRepository, type AuthRepository } from "./auth/repository.ts";
import { createClaudeAnswerModel } from "./chat/answer.ts";
import { createGeminiAnswerModel } from "./chat/gemini.ts";
import { createChatRepository } from "./chat/repository.ts";
import { createPgRetriever } from "./chat/retrieve.ts";
import { loadConfig } from "./config.ts";
import { createDocumentRepository } from "./documents/repository.ts";
import { createLocalEmbedder } from "./ingestion/embed.ts";
import { createIngestionWorker } from "./ingestion/worker.ts";
import { loadSnapshot, startAutosave } from "./memory/snapshot.ts";
import { createMemoryDocChat } from "./memory/store.ts";

const config = loadConfig();
const embedder = createLocalEmbedder();
const answerModel =
  config.answerProvider === "gemini"
    ? createGeminiAnswerModel(config.answerModel, config.geminiApiKey)
    : createClaudeAnswerModel(config.answerModel);
const answerKeyMissing =
  config.answerProvider === "gemini" ? !config.geminiApiKey : !process.env.ANTHROPIC_API_KEY;
const answerKeyName = config.answerProvider === "gemini" ? "GEMINI_API_KEY" : "ANTHROPIC_API_KEY";
console.log(`[chat] answers by ${config.answerProvider} (${config.answerModel})`);
if (answerKeyMissing) {
  console.warn(`[chat] ${answerKeyName} is not set: questions will fail until it is added to .env.`);
}

let pool: pg.Pool | null = null;
let snapshotSaver: { flush(): void; stop(): void } | null = null;
let authRepo: AuthRepository;
let docChat: DocChatDeps;
if (config.databaseUrl) {
  pool = new pg.Pool({ connectionString: config.databaseUrl, max: 10 });
  pool.on("error", (err) => console.error("[db] idle client error:", err.message));
  authRepo = createPgAuthRepository(pool);
  docChat = {
    documentRepo: createDocumentRepository(pool),
    chatRepo: createChatRepository(pool),
    worker: createIngestionWorker(pool, embedder),
    retrieve: createPgRetriever(pool, embedder),
    answerModel,
  };
} else {
  const memoryAuth = createMemoryAuthRepository();
  const memoryDocChat = createMemoryDocChat(embedder, answerModel);
  authRepo = memoryAuth.repo;
  docChat = memoryDocChat;
  const snapshotFile = config.memorySnapshotFile;
  if (snapshotFile) {
    const snapshot = loadSnapshot(snapshotFile);
    if (snapshot) {
      memoryAuth.state.import(snapshot.auth);
      memoryDocChat.state.import(snapshot.docChat);
    }
    console.warn(
      `[storage] DATABASE_URL not set: using in-memory storage, saved to ${snapshotFile} between restarts` +
        (snapshot ? ` (loaded ${snapshot.auth.users.length} user(s), ${snapshot.docChat.documents.length} document(s))` : ""),
    );
    snapshotSaver = startAutosave(snapshotFile, {
      export: () => ({ auth: memoryAuth.state.export(), docChat: memoryDocChat.state.export() }),
    });
  } else {
    console.warn("[storage] DATABASE_URL not set: using in-memory storage. All data is lost on restart.");
  }
}
const { worker } = docChat;
const app = createApp({ config, authRepo, docChat });

// Finish uploads a previous process left half-indexed.
worker
  .resumePending()
  .then((count) => count && console.log(`[ingestion] resumed ${count} pending version(s)`))
  .catch((err: Error) => console.error("[ingestion] resume failed:", err.message));

const server = app.listen(config.port, () => {
  console.log(`API listening on http://localhost:${config.port}`);
});

// Expired sessions are already rejected on read; this just keeps the table small.
const sweep = setInterval(() => {
  authRepo.deleteExpiredSessions(new Date()).catch((err: Error) => {
    console.error("[sessions] cleanup failed:", err.message);
  });
}, 60 * 60 * 1000);
sweep.unref();

function shutdown(signal: string) {
  console.log(`${signal} received, shutting down`);
  clearInterval(sweep);
  snapshotSaver?.stop();
  snapshotSaver?.flush();
  server.close(() => {
    (pool ? pool.end() : Promise.resolve()).finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
