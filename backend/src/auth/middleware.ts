import type { RequestHandler, Response } from "express";
import type { AppConfig } from "../config.ts";
import { HttpError } from "../http/errors.ts";
import type { AuthRepository } from "./repository.ts";
import type { PublicUser } from "./schemas.ts";
import { clearSessionCookie, hashToken, readSessionToken } from "./sessions.ts";

/** Rejects the request with 401 unless it carries a live session. Sets res.locals.user. */
export function requireAuth(config: AppConfig, repo: AuthRepository): RequestHandler {
  return async (req, res, next) => {
    const token = readSessionToken(req, config);
    const user = token ? await repo.findSessionUser(hashToken(token), new Date()) : null;
    if (!user) {
      if (token) clearSessionCookie(res, config);
      throw new HttpError(401, "unauthenticated", "Please sign in.");
    }
    res.locals.user = user;
    next();
  };
}

export function currentUser(res: Response): PublicUser {
  return res.locals.user as PublicUser;
}
