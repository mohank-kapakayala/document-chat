import cookieParser from "cookie-parser";
import express from "express";
import helmet from "helmet";
import type { AuthRepository } from "./auth/repository.ts";
import { authRouter } from "./auth/routes.ts";
import type { AppConfig } from "./config.ts";
import { errorHandler, notFoundHandler } from "./http/errors.ts";
import { requestLogger, requireSameOrigin } from "./http/security.ts";

export interface AppDeps {
  config: AppConfig;
  authRepo: AuthRepository;
}

export function createApp({ config, authRepo }: AppDeps) {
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
  app.use("/api/auth", authRouter(config, authRepo));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
