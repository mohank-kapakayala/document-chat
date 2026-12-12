import cookieParser from "cookie-parser";
import express from "express";
import helmet from "helmet";
import { requireAuth } from "./auth/middleware.ts";
import type { AuthRepository } from "./auth/repository.ts";
import { authRouter } from "./auth/routes.ts";
import type { AnswerModel } from "./chat/answer.ts";
import type { ChatRepository } from "./chat/repository.ts";
import type { Retriever } from "./chat/retrieve.ts";
import { chatRouter } from "./chat/routes.ts";
import type { AppConfig } from "./config.ts";
import type { DocumentRepository } from "./documents/repository.ts";
import { documentsRouter } from "./documents/routes.ts";
import type { IngestionWorker } from "./ingestion/worker.ts";
import { errorHandler, notFoundHandler } from "./http/errors.ts";
import { requestLogger, requireSameOrigin } from "./http/security.ts";

/** Documents and chat, backed by Postgres or the in-memory store. Optional so auth can be tested on its own. */
export interface DocChatDeps {
  documentRepo: DocumentRepository;
  chatRepo: ChatRepository;
  worker: IngestionWorker;
  retrieve: Retriever;
  answerModel: AnswerModel;
  /** Removes a deleted account's data when the user row's cascade doesn't (in-memory store). */
  removeUserData?: (userId: string) => Promise<void>;
}

export interface AppDeps {
  config: AppConfig;
  authRepo: AuthRepository;
  docChat?: DocChatDeps;
}

export function createApp({ config, authRepo, docChat }: AppDeps) {
  const app = express();
  app.set("trust proxy", config.trustProxy);

  app.use(helmet());
  if (config.nodeEnv !== "test") app.use(requestLogger);
  app.use(express.json({ limit: "16kb" }));
  app.use(cookieParser());
  app.use(requireSameOrigin(config.allowedOrigins));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });
  app.use("/api/auth", authRouter(config, authRepo, docChat?.removeUserData));
  if (docChat) {
    const auth = requireAuth(config, authRepo);
    app.use("/api/documents", documentsRouter(config, docChat.documentRepo, docChat.worker, auth));
    app.use(
      "/api/chats",
      chatRouter({
        config,
        repo: docChat.chatRepo,
        retrieve: docChat.retrieve,
        answerModel: docChat.answerModel,
        requireAuth: auth,
      }),
    );
  }

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
