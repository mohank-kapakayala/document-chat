import { z } from 'zod';
import {
  API_BASE_PATH,
  API_ERROR_CODE,
  API_ROUTES,
  DEFAULT_ERROR_MESSAGES,
  HTTP_STATUS,
} from '@/constants';
import type { ApiErrorBody } from '@/types/api';
import {
  chatSchema,
  chatSummarySchema,
  type Chat,
  type ChatSummary,
  type StreamEvent,
} from '@/types/chat';
import { ApiError, notifyUnauthorized } from '@/utils/errors';
import { parseEventStream } from '@/utils/sse';
import { apiFetch } from './client';

const chatListSchema = z.array(chatSummarySchema);

// Sends a question and yields the answer as it streams:
// meta → token* → citations | no_answer → done (or error).
async function* ask(id: string, content: string, signal: AbortSignal): AsyncGenerator<StreamEvent> {
  const response = await fetch(`${API_BASE_PATH}${API_ROUTES.chatMessages(id)}`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify({ content }),
    signal,
  });
  if (!response.ok || !response.body) {
    const payload = (await response.json().catch(() => ({}))) as ApiErrorBody;
    const code = payload.error?.code ?? API_ERROR_CODE.HTTP_ERROR;
    if (response.status === HTTP_STATUS.UNAUTHORIZED && code === API_ERROR_CODE.UNAUTHENTICATED) {
      notifyUnauthorized();
    }
    throw new ApiError(
      response.status,
      code,
      payload.error?.message ?? DEFAULT_ERROR_MESSAGES.requestFailed,
    );
  }
  yield* parseEventStream(response.body);
}

export const chatsApi = {
  list: (): Promise<ChatSummary[]> => apiFetch(API_ROUTES.chats, { schema: chatListSchema }),
  get: (id: string): Promise<Chat> => apiFetch(API_ROUTES.chat(id), { schema: chatSchema }),
  create: (scopeDocumentIds: string[]): Promise<Chat> =>
    apiFetch(API_ROUTES.chats, { method: 'POST', body: { scopeDocumentIds }, schema: chatSchema }),
  updateScope: (id: string, scopeDocumentIds: string[]): Promise<Chat> =>
    apiFetch(API_ROUTES.chat(id), {
      method: 'PATCH',
      body: { scopeDocumentIds },
      schema: chatSchema,
    }),
  remove: (id: string): Promise<void> => apiFetch(API_ROUTES.chat(id), { method: 'DELETE' }),
  ask,
};
