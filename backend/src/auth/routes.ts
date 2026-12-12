import { Router, type Request, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import type { AppConfig } from "../config.ts";
import { HttpError } from "../http/errors.ts";
import { currentUser, requireAuth } from "./middleware.ts";
import { getDummyHash, hashPassword, verifyPassword } from "./passwords.ts";
import type { AuthRepository } from "./repository.ts";
import { credentialsSchema, deleteAccountSchema, signupSchema, type PublicUser } from "./schemas.ts";
import {
  clearSessionCookie,
  hashToken,
  newSessionToken,
  readSessionToken,
  setSessionCookie,
} from "./sessions.ts";

const INVALID_CREDENTIALS = new HttpError(
  401,
  "invalid_credentials",
  "Email or password is incorrect.",
);

/**
 * onUserDeleted removes data stored outside the auth repository (the in-memory document
 * store). Postgres needs none: deleting the user cascades to everything they own.
 */
export function authRouter(
  config: AppConfig,
  repo: AuthRepository,
  onUserDeleted?: (userId: string) => Promise<void>,
): Router {
  const router = Router();

  const limiter = (windowMs: number, limit: number) =>
    rateLimit({
      windowMs,
      limit,
      skip: () => !config.rateLimit,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      handler: (_req, res) => {
        res.status(429).json({
          error: { code: "rate_limited", message: "Too many attempts. Try again in a few minutes." },
        });
      },
    });

  /** Ends any session the request already carries, then starts a fresh one. */
  async function startSession(req: Request, res: Response, user: PublicUser) {
    const previous = readSessionToken(req, config);
    if (previous) await repo.deleteSession(hashToken(previous));

    const token = newSessionToken();
    const expiresAt = new Date(Date.now() + config.sessionTtlMs);
    await repo.createSession({ tokenHash: hashToken(token), userId: user.id, expiresAt });
    setSessionCookie(res, config, token, expiresAt);
  }

  router.post("/signup", limiter(60 * 60 * 1000, 10), async (req, res) => {
    const input = signupSchema.parse(req.body);
    const user = await repo.createUser({
      email: input.email,
      name: input.name,
      passwordHash: await hashPassword(input.password),
    });
    if (!user) {
      throw new HttpError(
        409,
        "email_taken",
        "An account with this email already exists. Try signing in instead.",
      );
    }
    await startSession(req, res, user);
    res.status(201).json(user);
  });

  router.post("/login", limiter(15 * 60 * 1000, 10), async (req, res) => {
    const parsed = credentialsSchema.safeParse(req.body);
    if (!parsed.success) throw INVALID_CREDENTIALS;
    const { email, password } = parsed.data;

    const record = await repo.findUserByEmail(email);
    // Always run one hash verification so timing doesn't reveal whether the account exists.
    const ok = await verifyPassword(record?.passwordHash ?? (await getDummyHash()), password);
    if (!record || !ok) throw INVALID_CREDENTIALS;

    const user: PublicUser = { id: record.id, email: record.email, name: record.name };
    await startSession(req, res, user);
    res.json(user);
  });

  router.post("/logout", async (req, res) => {
    const token = readSessionToken(req, config);
    if (token) await repo.deleteSession(hashToken(token));
    clearSessionCookie(res, config);
    res.status(204).end();
  });

  // Permanently deletes the account and everything in it. Requires the current password.
  router.delete("/account", limiter(15 * 60 * 1000, 10), requireAuth(config, repo), async (req, res) => {
    const { password } = deleteAccountSchema.parse(req.body ?? {});
    const user = currentUser(res);
    const record = await repo.findUserByEmail(user.email);
    if (!record || record.id !== user.id || !(await verifyPassword(record.passwordHash, password))) {
      throw new HttpError(403, "invalid_password", "That password is incorrect.");
    }
    await onUserDeleted?.(user.id);
    await repo.deleteUser(user.id);
    clearSessionCookie(res, config);
    res.status(204).end();
  });

  router.get("/me", requireAuth(config, repo), (_req, res) => {
    res.set("Cache-Control", "no-store");
    res.json(currentUser(res));
  });

  return router;
}
