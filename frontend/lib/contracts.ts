/**
 * API contract shared with the Express backend.
 * Move to packages/shared once the backend workspace exists; both sides import it.
 */
import { z } from "zod";

export const userSchema = z.object({
  id: z.string(),
  email: z.email(),
  name: z.string(),
});
export type User = z.infer<typeof userSchema>;

export const credentialsSchema = z.object({
  email: z.email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});
export type Credentials = z.infer<typeof credentialsSchema>;

export const signupSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(80),
  email: z.email("Enter a valid email address"),
  password: z
    .string()
    .min(10, "Use at least 10 characters")
    .max(128, "Use at most 128 characters"),
});
export type SignupInput = z.infer<typeof signupSchema>;

export const ingestionStatusSchema = z.enum([
  "queued",
  "parsing",
  "embedding",
  "ready",
  "failed",
]);
export type IngestionStatus = z.infer<typeof ingestionStatusSchema>;

export const documentVersionSchema = z.object({
  id: z.string(),
  versionNumber: z.number().int().positive(),
  status: ingestionStatusSchema,
  /** 0–100, only meaningful while parsing/embedding */
  progress: z.number().min(0).max(100),
  failureReason: z.string().nullable(),
  sizeBytes: z.number(),
  pageCount: z.number().nullable(),
  tableCount: z.number().nullable(),
  createdAt: z.string(),
});
export type DocumentVersion = z.infer<typeof documentVersionSchema>;

export const documentSchema = z.object({
  id: z.string(),
  name: z.string(),
  mimeType: z.string(),
  /** The version answers come from. Null until the first version is ready. */
  activeVersionId: z.string().nullable(),
  /** Newest upload; may differ from active while it is still processing. */
  latestVersion: documentVersionSchema,
  versions: z.array(documentVersionSchema),
  summary: z.string().nullable(),
  suggestedQuestions: z.array(z.string()),
  updatedAt: z.string(),
});
export type DocumentItem = z.infer<typeof documentSchema>;

export const citationSchema = z.object({
  index: z.number().int().positive(),
  chunkId: z.string(),
  documentId: z.string(),
  versionId: z.string(),
  versionNumber: z.number().int().positive(),
  documentName: z.string(),
  page: z.number().nullable(),
  snippet: z.string(),
  status: z.enum(["active", "deleted"]),
});
export type Citation = z.infer<typeof citationSchema>;

export const messageSchema = z.object({
  id: z.string(),
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  citations: z.array(citationSchema),
  /** Assistant declined because the documents don't support an answer. */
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
  /** Empty = all ready documents. */
  scopeDocumentIds: z.array(z.string()),
  messages: z.array(messageSchema),
});
export type Chat = z.infer<typeof chatSchema>;

/** Answer stream events (meta → token* → citations | no_answer → done). */
export const streamEventSchema = z.discriminatedUnion("event", [
  z.object({ event: z.literal("meta"), data: z.object({ messageId: z.string() }) }),
  z.object({ event: z.literal("token"), data: z.object({ text: z.string() }) }),
  z.object({ event: z.literal("citations"), data: z.array(citationSchema) }),
  z.object({ event: z.literal("no_answer"), data: z.object({ reason: z.string() }) }),
  z.object({ event: z.literal("done"), data: z.object({}).loose() }),
  z.object({
    event: z.literal("error"),
    data: z.object({ code: z.string(), message: z.string() }),
  }),
]);
export type StreamEvent = z.infer<typeof streamEventSchema>;

export const UPLOAD_LIMITS = {
  maxBytes: 50 * 1024 * 1024,
  accept: {
    "application/pdf": [".pdf"],
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
    "text/plain": [".txt"],
    "text/markdown": [".md"],
  } as Record<string, string[]>,
} as const;
