import { Router, type RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import multer from "multer";
import { z } from "zod";
import { currentUser } from "../auth/middleware.ts";
import type { AppConfig } from "../config.ts";
import { HttpError } from "../http/errors.ts";
import { looksLikeType, mimeTypeForName } from "../ingestion/extract.ts";
import type { IngestionWorker } from "../ingestion/worker.ts";
import type { DocumentRepository } from "./repository.ts";

const idParams = z.object({ id: z.uuid() });
const uploadBody = z.object({ documentId: z.uuid().optional() });

const NOT_FOUND = () => new HttpError(404, "not_found", "Document not found.");

/** Keeps only the file's base name, without control characters, at a sane length. */
export function cleanFileName(raw: string): string {
  const base = raw.split(/[\\/]/).pop() ?? "";
  // eslint-disable-next-line no-control-regex
  const cleaned = base.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 200);
  return cleaned || "document";
}

export function documentsRouter(
  config: AppConfig,
  repo: DocumentRepository,
  worker: IngestionWorker,
  requireAuth: RequestHandler,
): Router {
  const router = Router();
  router.use(requireAuth);

  // Memory storage: the bytes go straight to Postgres; nothing is written to local disk.
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: config.uploadMaxBytes, files: 1, fields: 5 },
    defParamCharset: "utf8",
  }).single("file");

  const receiveFile: RequestHandler = (req, res, next) => {
    upload(req, res, (err: unknown) => {
      if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          const limitMb = Math.round(config.uploadMaxBytes / 1024 / 1024);
          return next(new HttpError(413, "too_large", `Files can be up to ${limitMb} MB.`));
        }
        return next(new HttpError(400, "invalid_upload", "The upload could not be read."));
      }
      next(err);
    });
  };

  router.get("/", async (_req, res) => {
    res.json(await repo.list(currentUser(res).id));
  });

  router.get("/:id", async (req, res) => {
    const { id } = idParams.parse(req.params);
    const document = await repo.get(currentUser(res).id, id);
    if (!document) throw NOT_FOUND();
    res.json(document);
  });

  // Uploads are parsed and embedded on this server: cap them per user.
  const uploadLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 30,
    keyGenerator: (_req, res) => currentUser(res).id,
    skip: () => !config.rateLimit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({ error: { code: "rate_limited", message: "Upload limit reached. Try again later." } });
    },
  });

  router.post("/", uploadLimiter, receiveFile, async (req, res) => {
    const { documentId } = uploadBody.parse(req.body ?? {});
    const file = req.file;
    if (!file || file.size === 0) {
      throw new HttpError(400, "invalid_upload", "Choose a non-empty file to upload.");
    }
    const name = cleanFileName(file.originalname);
    const mimeType = mimeTypeForName(name);
    if (!mimeType) {
      throw new HttpError(415, "unsupported_type", "Only PDF, TXT and MD files are supported.");
    }
    if (!looksLikeType(file.buffer, mimeType)) {
      throw new HttpError(415, "unsupported_type", "The file's contents don't match its type.");
    }

    const result = await repo.addVersion({
      userId: currentUser(res).id,
      documentId,
      name,
      mimeType,
      file: file.buffer,
    });
    if (!result) throw NOT_FOUND();
    worker.enqueue(result.versionId);
    res.status(201).json(result.document);
  });

  router.post("/:id/retry", async (req, res) => {
    const { id } = idParams.parse(req.params);
    const userId = currentUser(res).id;
    const versionId = await repo.requeueFailed(userId, id);
    if (!versionId) {
      if (!(await repo.get(userId, id))) throw NOT_FOUND();
      throw new HttpError(409, "not_retryable", "Only a failed upload can be retried.");
    }
    worker.enqueue(versionId);
    res.json(await repo.get(userId, id));
  });

  router.delete("/:id", async (req, res) => {
    const { id } = idParams.parse(req.params);
    if (!(await repo.remove(currentUser(res).id, id))) throw NOT_FOUND();
    res.status(204).end();
  });

  return router;
}
