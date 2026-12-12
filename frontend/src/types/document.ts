// API contract shared with the Express backend. Move to packages/shared once the
// backend workspace exists, so both sides import the same schemas.
import { z } from 'zod';
import { INGESTION_STATUS, UPLOAD_STATE, VERSION_CONFLICT_CHOICE } from '@/constants';

export const ingestionStatusSchema = z.enum(INGESTION_STATUS);
export type IngestionStatus = z.infer<typeof ingestionStatusSchema>;

export const documentVersionSchema = z.object({
  id: z.string(),
  versionNumber: z.number().int().positive(),
  status: ingestionStatusSchema,
  // 0–100, only meaningful while parsing/embedding.
  progress: z.number().min(0).max(100),
  failureReason: z.string().nullable(),
  sizeBytes: z.number(),
  pageCount: z.number().nullable(),
  // A retry could succeed (false for deterministic failures such as a scanned PDF).
  canRetry: z.boolean(),
  // The text contains instructions aimed at an AI. Warned about; never obeyed.
  containsInstructions: z.boolean(),
  createdAt: z.string(),
});
export type DocumentVersion = z.infer<typeof documentVersionSchema>;

export const documentSchema = z.object({
  id: z.string(),
  name: z.string(),
  mimeType: z.string(),
  // The version answers come from. Null until the first version is ready.
  activeVersionId: z.string().nullable(),
  // Newest upload; may differ from active while it is still processing.
  latestVersion: documentVersionSchema,
  versions: z.array(documentVersionSchema),
  updatedAt: z.string(),
});
export type DocumentItem = z.infer<typeof documentSchema>;

export interface UploadDocumentRequest {
  file: File;
  // Set to add a new version to this document instead of creating one.
  documentId?: string;
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}

export type UploadState = (typeof UPLOAD_STATE)[keyof typeof UPLOAD_STATE];

// One row of the upload queue while its bytes are being sent.
export interface UploadItem {
  key: string;
  name: string;
  size: number;
  progress: number;
  state: UploadState;
  error?: string;
  abort: () => void;
}

export type VersionConflictChoice =
  (typeof VERSION_CONFLICT_CHOICE)[keyof typeof VERSION_CONFLICT_CHOICE];

// An upload whose name matches an existing document, waiting on the user's choice.
export interface VersionConflict {
  file: File;
  existing: DocumentItem;
  resolve: (choice: VersionConflictChoice) => void;
}
