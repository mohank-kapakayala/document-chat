export const COMMON_LABELS = {
  appName: 'DocChat',
  appDescription:
    'Ask questions about your own documents and see exactly where every answer comes from.',
  cancel: 'Cancel',
  close: 'Close',
  retry: 'Retry',
  tryAgain: 'Try again',
  loading: 'Loading',
  genericError: 'Something went wrong. Please try again.',
} as const;

export const PAGE_TITLES = {
  titleTemplate: `%s · ${COMMON_LABELS.appName}`,
  login: 'Sign in',
  signup: 'Create account',
  newChat: 'New chat',
  chat: 'Chat',
  documents: 'Documents',
  document: 'Document',
} as const;

export const DEFAULT_ERROR_MESSAGES = {
  networkError: "Can't reach the server. Check your connection and try again.",
  serverError: 'The server had a problem. Please try again.',
  requestFailed: 'Request failed.',
  notFound: (resource: string) => `${resource} not found.`,
  fileTooLarge: 'This file is larger than 25 MB.',
} as const;
