// Server-side ingestion stages of one document version, in order.
export const INGESTION_STATUS = {
  QUEUED: 'queued',
  PARSING: 'parsing',
  EMBEDDING: 'embedding',
  READY: 'ready',
  FAILED: 'failed',
} as const;

export const MESSAGE_ROLE = {
  USER: 'user',
  ASSISTANT: 'assistant',
} as const;

// A citation to a deleted document keeps its place in the answer but loses its text.
export const CITATION_STATUS = {
  ACTIVE: 'active',
  DELETED: 'deleted',
  // The cited version has since been replaced by a newer one.
  SUPERSEDED: 'superseded',
} as const;

// Lifecycle of an assistant answer as the UI shows it.
export const ANSWER_STATUS = {
  COMPLETE: 'complete',
  STREAMING: 'streaming',
  ERROR: 'error',
  STOPPED: 'stopped',
} as const;

export const UPLOAD_STATE = {
  UPLOADING: 'uploading',
  ERROR: 'error',
} as const;

// What the user picked when an upload has the same name as an existing document.
export const VERSION_CONFLICT_CHOICE = {
  NEW_VERSION: 'new-version',
  SEPARATE: 'separate',
  CANCEL: 'cancel',
} as const;

export const AUTH_MODE = {
  LOGIN: 'login',
  SIGNUP: 'signup',
} as const;

export const HTTP_STATUS = {
  NETWORK_ERROR: 0,
  NO_CONTENT: 204,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  PAYLOAD_TOO_LARGE: 413,
  SERVER_ERROR: 500,
} as const;

export const API_ERROR_CODE = {
  UNAUTHENTICATED: 'unauthenticated',
  NETWORK_ERROR: 'network_error',
  HTTP_ERROR: 'http_error',
  NOT_FOUND: 'not_found',
  TOO_LARGE: 'too_large',
} as const;
