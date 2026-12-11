import type { ErrorRequestHandler, RequestHandler } from "express";
import { z } from "zod";

/** Every error response has this shape: { error: { code, message, fields? } }. */
export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.code = code;
  }
}

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ error: { code: "not_found", message: "Not found." } });
};

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (res.headersSent) return;

  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }
  if (err instanceof z.ZodError) {
    res.status(400).json({
      error: {
        code: "validation_error",
        message: "Some fields are invalid.",
        fields: z.flattenError(err).fieldErrors,
      },
    });
    return;
  }
  // body-parser errors (malformed JSON, body too large) carry a client status.
  const status = typeof err?.status === "number" ? err.status : 500;
  if (status >= 400 && status < 500) {
    res.status(status).json({
      error: { code: err.type ?? "bad_request", message: "The request could not be processed." },
    });
    return;
  }

  // Log the failure without request bodies, cookies or headers.
  console.error(`[error] ${req.method} ${req.path}:`, err instanceof Error ? err.stack : err);
  res.status(500).json({ error: { code: "internal", message: "Something went wrong." } });
};
