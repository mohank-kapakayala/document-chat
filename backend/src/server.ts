import pg from "pg";
import { createApp, type DocChatDeps } from "./app.ts";
import { createMemoryAuthRepository } from "./auth/memory-repository.ts";
import { createPgAuthRepository, type AuthRepository } from "./auth/repository.ts";
import { createClaudeAnswerModel } from "./chat/answer.ts";
import { createChatRepository } from "./chat/repository.ts";
import { createPgRetriever } from "./chat/retrieve.ts";
import { loadConfig } from "./config.ts";
import { createDocumentRepository } from "./documents/repository.ts";
import { createLocalEmbedder } from "./ingestion/embed.ts";
import { createIngestionWorker } from "./ingestion/worker.ts";
import { createMemoryDocChat } from "./memory/store.ts";

const config = loadConfig();
const embedder = createLocalEmbedder();
const answerModel = createClaudeAnswerModel(config.answerModel);

let pool: pg.Pool | null = null;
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
  console.warn("[storage] DATABASE_URL not set: using in-memory storage. All data is lost on restart.");
  authRepo = createMemoryAuthRepository().repo;
  docChat = createMemoryDocChat(embedder, answerModel);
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
  server.close(() => {
    (pool ? pool.end() : Promise.resolve()).finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
