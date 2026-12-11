/**
 * Fetch wrapper for the Express API. Requests go to same-origin `/api/*`,
 * which next.config.ts rewrites to the backend, so the httpOnly session cookie
 * is first-party and no token is ever visible to JavaScript.
 */
import type { z } from "zod";
import { ApiError, notifyUnauthorized } from "@/lib/errors";

interface ErrorBody {
  error?: { code?: string; message?: string };
}

export async function apiFetch<T>(
  path: string,
  { method = "GET", body, schema }: { method?: string; body?: unknown; schema?: z.ZodType<T> } = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "network_error", "Can't reach the server. Check your connection and try again.");
  }

  if (!res.ok) {
    const payload = (await res.json().catch(() => ({}))) as ErrorBody;
    const code = payload.error?.code ?? "http_error";
    // Only a missing/expired session triggers the global sign-out redirect;
    // "invalid_credentials" on the login form must not.
    if (res.status === 401 && code === "unauthenticated") notifyUnauthorized();
    throw new ApiError(
      res.status,
      code,
      payload.error?.message ??
        (res.status >= 500 ? "The server had a problem. Please try again." : "Request failed."),
    );
  }

  if (res.status === 204) return undefined as T;
  const data: unknown = await res.json();
  return schema ? schema.parse(data) : (data as T);
}
