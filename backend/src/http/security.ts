import type { RequestHandler } from "express";
import { HttpError } from "./errors.ts";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * CSRF defence in depth (the session cookie is already SameSite=Lax):
 * reject state-changing requests that a browser marks as cross-site, or whose
 * Origin is not the frontend. Non-browser clients send neither header.
 */
export function requireSameOrigin(allowedOrigins: string[]): RequestHandler {
  const allowed = new Set(allowedOrigins);
  return (req, _res, next) => {
    if (SAFE_METHODS.has(req.method)) return next();
    const fetchSite = req.get("sec-fetch-site");
    const origin = req.get("origin");
    if (fetchSite === "cross-site" || (origin && !allowed.has(origin))) {
      return next(new HttpError(403, "forbidden_origin", "Request origin not allowed."));
    }
    next();
  };
}

/** Request log line: method, path, status, duration. No bodies, cookies or query strings. */
export const requestLogger: RequestHandler = (req, res, next) => {
  const start = performance.now();
  res.on("finish", () => {
    const ms = (performance.now() - start).toFixed(0);
    console.log(`${req.method} ${req.originalUrl.split("?")[0]} ${res.statusCode} ${ms}ms`);
  });
  next();
};
