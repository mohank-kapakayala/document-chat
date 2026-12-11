import { createHash, randomBytes } from "node:crypto";
import type { CookieOptions, Request, Response } from "express";
import type { AppConfig } from "../config.ts";

/** 256-bit random token. Only the client holds it; the database stores its hash. */
export function newSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): Buffer {
  return createHash("sha256").update(token).digest();
}

/** `__Host-` prefix pins the cookie to this host and path / (requires Secure). */
export function cookieName(config: AppConfig): string {
  return config.cookieSecure ? "__Host-sid" : "sid";
}

function cookieOptions(config: AppConfig): CookieOptions {
  return { httpOnly: true, secure: config.cookieSecure, sameSite: "lax", path: "/" };
}

export function readSessionToken(req: Request, config: AppConfig): string | null {
  const value: unknown = req.cookies?.[cookieName(config)];
  return typeof value === "string" && value.length > 0 && value.length <= 128 ? value : null;
}

export function setSessionCookie(res: Response, config: AppConfig, token: string, expiresAt: Date) {
  res.cookie(cookieName(config), token, { ...cookieOptions(config), expires: expiresAt });
}

export function clearSessionCookie(res: Response, config: AppConfig) {
  res.clearCookie(cookieName(config), cookieOptions(config));
}
