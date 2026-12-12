export const CHAT_LABELS = {
  loading: 'Loading chat',
  notFound: 'Chat not found',
  loadFailed: "Couldn't load this chat",
  startNewChat: 'Start a new chat',
  answerReady: 'Answer ready.',
  answerInterrupted: 'The answer was interrupted.',
  noReadyDocuments: 'Upload a document and wait for it to be ready to ask questions.',
} as const;

export const NEW_CHAT_LABELS = {
  loading: 'Loading',
  startFailed: "Couldn't start a chat. Please try again.",
  emptyTitle: 'Start by uploading a document',
  emptyDescription:
    'Upload contracts, policies, manuals or reports. Every answer will show exactly which page it came from.',
  uploadDocuments: 'Upload documents',
  title: 'What do you want to know?',
  trustNote: "Answers come only from your documents. If they don't say, I'll tell you.",
  stillProcessing: 'Your documents are still processing. You can ask once one is ready.',
  startingChat: 'Starting chat…',
  waitingForProcessing: 'Waiting for a document to finish processing…',
  uploadToAsk: 'Upload a document to start asking questions.',
} as const;

export const COMPOSER_LABELS = {
  inputLabel: 'Ask a question about your documents',
  placeholder: 'Ask about your documents…',
  stop: 'Stop answering',
  send: 'Send question',
  tooLong: (maxLength: number) => `Questions are limited to ${maxLength} characters.`,
  hint: 'Answers come only from your documents, with sources. Enter to send, Shift+Enter for a new line.',
} as const;

export const ASSISTANT_MESSAGE_LABELS = {
  noAnswer: "I couldn't find this in your documents.",
  noAnswerHint: "Try rephrasing, or check that the right documents are in this chat's scope.",
  searching: 'Searching your documents…',
  interrupted: 'The answer was interrupted. ',
  failed: 'Something went wrong.',
  noSources: 'No sources were attached to this answer. Treat it with caution.',
  sources: 'Sources',
} as const;

export const CITATION_LABELS = {
  sourceDeleted: 'Source deleted',
  label: (documentName: string, versionNumber: number, page: number | null) =>
    `${documentName} · v${versionNumber}${page ? ` · p. ${page}` : ''}`,
  chipAriaLabel: (index: number, description: string) => `Source ${index}: ${description}`,
  deleted: 'deleted',
  supersededSuffix: ' · replaced by a newer version',
  linksNotClickable: 'Links in answers are not clickable',
} as const;

export const SCOPE_PICKER_LABELS = {
  allDocuments: 'All documents',
  oneDocument: '1 document',
  documentCount: (count: number) => `${count} documents`,
  answeringFrom: 'Answering from: ',
  description: 'Choose which documents this chat answers from.',
  allReadyDocuments: 'All ready documents',
  processing: 'processing',
  failed: 'failed',
} as const;

export const SOURCES_PANEL_LABELS = {
  title: 'Sources',
  close: 'Close sources',
  version: (versionNumber: number, page: number | null) =>
    `v${versionNumber}${page ? ` · page ${page}` : ''}`,
  openDocument: 'Open document',
  superseded: 'This version has since been replaced by a newer one.',
} as const;
