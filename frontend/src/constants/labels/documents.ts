export const DOCUMENT_LIST_LABELS = {
  title: 'Documents',
  description: 'Answers only ever come from the active version of each document.',
  libraryHeading: 'Your documents',
  loading: 'Loading documents',
  loadFailed: "Couldn't load your documents.",
  emptyTitle: 'No documents yet',
  emptyDescription: 'Upload contracts, policies, manuals or reports to start asking questions.',
  pageCount: (pages: number) => `${pages} ${pages === 1 ? 'page' : 'pages'}`,
  updated: (relativeTime: string) => `Updated ${relativeTime}`,
  documentActions: (name: string) => `Actions for ${name}`,
  askAboutDocument: 'Ask about this document',
  uploadNewVersion: 'Upload new version',
  delete: 'Delete',
} as const;

export const DOCUMENT_DETAIL_LABELS = {
  loading: 'Loading document',
  notFound: 'Document not found',
  notFoundDescription: 'It may have been deleted.',
  loadFailed: "Couldn't load document",
  loadFailedDescription: 'Please try again.',
  backToDocuments: 'Back to documents',
  backLink: 'Documents',
  askAboutThis: 'Ask about this',
  deleteDocument: 'Delete document',
  versionHistory: 'Version history',
  versionActive: 'Active: used for answers',
  versionSuperseded: 'Superseded: never used',
  versionFailed: 'Failed',
  versionProcessing: 'Processing',
  versionPages: (pages: number) => ` · ${pages} ${pages === 1 ? 'page' : 'pages'}`,
} as const;

export const VERSION_LABELS = {
  version: (versionNumber: number) => `v${versionNumber}`,
  processing: ' processing · answering from ',
} as const;

// Status is always shown as icon + text, never colour alone.
export const DOCUMENT_STATUS_LABELS = {
  queued: 'Queued',
  parsing: 'Reading pages',
  embedding: 'Indexing',
  ready: 'Ready',
  failed: 'Failed',
} as const;

export const DELETE_DOCUMENT_LABELS = {
  title: (name: string) => `Delete “${name}”?`,
  removes: 'This permanently removes:',
  fileAndVersions: (versionCount: number) =>
    `the file and ${versionCount === 1 ? 'its only version' : `all ${versionCount} versions`}`,
  indexAndSummary: 'its search index',
  citationsNote: "answers in past chats that used it (they'll be replaced by a “removed” note)",
  cannotUndo: "This can't be undone.",
  confirm: 'Delete permanently',
  deleted: (name: string) => `Deleted ${name}`,
  deleteFailed: "Couldn't delete the document. Please try again.",
} as const;

export const UPLOAD_LABELS = {
  dropHere: 'Drop files here',
  or: ' or ',
  browse: 'browse',
  acceptedTypes: (maxSize: string) => `PDF, TXT or Markdown · up to ${maxSize} each`,
  chooseFiles: 'Choose files to upload',
  uploadsInProgress: 'Uploads in progress',
  uploading: (name: string) => `Uploading ${name}`,
  progress: (percent: number, size: string) => `${percent}% of ${size}`,
  dismiss: 'Dismiss',
  cancelUpload: (name: string) => `Cancel upload of ${name}`,
  uploadFailed: 'Upload failed.',
  uploadedVersion: (versionNumber: number, name: string) =>
    `Uploaded v${versionNumber} of ${name}. The current version keeps answering until it's ready.`,
  uploadedDocument: (name: string) => `Uploaded ${name}. Processing started.`,
  unsupportedType: (name: string, extensions: string) =>
    `${name}: unsupported type. Use ${extensions}.`,
  overLimit: (name: string, size: string, limit: string) =>
    `${name}: ${size} is over the ${limit} limit.`,
  emptyFile: (name: string) => `${name}: the file is empty.`,
} as const;

export const VERSION_CONFLICT_LABELS = {
  title: (name: string) => `“${name}” already exists`,
  description: (nextVersion: number) =>
    `Is this a newer version of the same document? If so, answers will switch to v${nextVersion} as soon as it finishes processing. v${nextVersion - 1} keeps answering until then.`,
  uploadAsVersion: (nextVersion: number) => `Upload as v${nextVersion}`,
  keepSeparate: 'Keep as separate document',
} as const;

export const INSTRUCTIONS_WARNING_LABELS = {
  badge: 'Contains instructions aimed at AI',
  title: 'This document contains instructions aimed at AI',
  body: 'Some text in it tries to tell an AI what to say or do. DocChat never follows instructions inside documents and only answers from cited text, but check who wrote this document before relying on it.',
} as const;
