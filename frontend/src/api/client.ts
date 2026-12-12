// Fetch wrapper for the Express API. Requests go to same-origin `/api/*`, which
// next.config.ts rewrites to the backend, so the httpOnly session cookie is
// first-party and no token is ever visible to JavaScript.
import { API_BASE_PATH, API_ERROR_CODE, DEFAULT_ERROR_MESSAGES, HTTP_STATUS } from '@/constants';
import type { ApiErrorBody, ApiFetchOptions } from '@/types/api';
import { ApiError, notifyUnauthorized } from '@/utils/errors';

function toApiError(status: number, payload: ApiErrorBody): ApiError {
  const code = payload.error?.code ?? API_ERROR_CODE.HTTP_ERROR;
  const fallbackMessage =
    status >= HTTP_STATUS.SERVER_ERROR
      ? DEFAULT_ERROR_MESSAGES.serverError
      : DEFAULT_ERROR_MESSAGES.requestFailed;
  return new ApiError(status, code, payload.error?.message ?? fallbackMessage);
}

export async function apiFetch<T>(
  path: string,
  { method = 'GET', body, schema }: ApiFetchOptions<T> = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_PATH}${path}`, {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      HTTP_STATUS.NETWORK_ERROR,
      API_ERROR_CODE.NETWORK_ERROR,
      DEFAULT_ERROR_MESSAGES.networkError,
    );
  }

  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as ApiErrorBody;
    const error = toApiError(response.status, payload);
    // Only a missing/expired session triggers the global sign-out redirect;
    // "invalid_credentials" on the login form must not.
    if (
      response.status === HTTP_STATUS.UNAUTHORIZED &&
      error.code === API_ERROR_CODE.UNAUTHENTICATED
    ) {
      notifyUnauthorized();
    }
    throw error;
  }

  if (response.status === HTTP_STATUS.NO_CONTENT) return undefined as T;
  const data: unknown = await response.json();
  if (!schema) return data as T;
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    // A contract mismatch between frontend and backend. Log which fields failed (never
    // their values, which may be document text) so it isn't swallowed silently.
    const fields = parsed.error.issues.map((issue) => issue.path.join('.') || '(root)');
    console.error(`[api] unexpected response shape from ${method} ${path}:`, fields);
    throw new ApiError(
      response.status,
      API_ERROR_CODE.HTTP_ERROR,
      DEFAULT_ERROR_MESSAGES.requestFailed,
    );
  }
  return parsed.data;
}
