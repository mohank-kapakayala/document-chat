// API contract shared with the Express backend. Move to packages/shared once the
// backend workspace exists, so both sides import the same schemas.
import { z } from 'zod';
import { ANSWER_STATUS, CITATION_STATUS, MESSAGE_ROLE } from '@/constants';

export const citationSchema = z.object({
  index: z.number().int().positive(),
  chunkId: z.string(),
  documentId: z.string(),
  versionId: z.string(),
  versionNumber: z.number().int().positive(),
  documentName: z.string(),
  page: z.number().nullable(),
  snippet: z.string(),
  // The exact supporting text inside the snippet, highlighted in the Sources panel.
  // Absent on answers saved before highlights existed: treated as "nothing to highlight".
  highlight: z.string().nullable().default(null),
  status: z.enum(CITATION_STATUS),
});
export type Citation = z.infer<typeof citationSchema>;

export const messageSchema = z.object({
  id: z.string(),
  role: z.enum(MESSAGE_ROLE),
  content: z.string(),
  citations: z.array(citationSchema),
  // Assistant declined because the documents don't support an answer.
  noAnswer: z.boolean(),
  createdAt: z.string(),
});
export type Message = z.infer<typeof messageSchema>;

export const chatSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  updatedAt: z.string(),
});
export type ChatSummary = z.infer<typeof chatSummarySchema>;

export const chatSchema = chatSummarySchema.extend({
  // Empty = all ready documents.
  scopeDocumentIds: z.array(z.string()),
  messages: z.array(messageSchema),
});
export type Chat = z.infer<typeof chatSchema>;

// Answer stream events (meta → token* → citations | no_answer → done).
export const streamEventSchema = z.discriminatedUnion('event', [
  z.object({ event: z.literal('meta'), data: z.object({ messageId: z.string() }) }),
  z.object({ event: z.literal('token'), data: z.object({ text: z.string() }) }),
  z.object({ event: z.literal('citations'), data: z.array(citationSchema) }),
  z.object({ event: z.literal('no_answer'), data: z.object({ reason: z.string() }) }),
  z.object({ event: z.literal('done'), data: z.object({}).loose() }),
  z.object({
    event: z.literal('error'),
    data: z.object({ code: z.string(), message: z.string() }),
  }),
]);
export type StreamEvent = z.infer<typeof streamEventSchema>;

export type AnswerStatus = (typeof ANSWER_STATUS)[keyof typeof ANSWER_STATUS];

// The answer currently being streamed; it lives outside the cached chat until it settles.
export interface StreamingAnswer {
  content: string;
  // null until the server sends the `citations` event.
  citations: Citation[] | null;
  noAnswer: boolean;
  status: Exclude<AnswerStatus, 'complete'>;
  error?: string;
}

// Which message's sources the panel shows, and which source to focus.
export interface SourcesSelection {
  messageId: string;
  index: number;
}
