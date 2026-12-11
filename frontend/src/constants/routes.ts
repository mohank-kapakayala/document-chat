export const ROUTES = {
  home: '/',
  login: '/login',
  signup: '/signup',
  newChat: '/chat',
  documents: '/documents',
} as const;

// Query-string keys the routes above read.
export const SEARCH_PARAMS = {
  next: 'next',
  document: 'doc',
  question: 'q',
} as const;

// Paths that carry an id or a query string.
export const ROUTE_BUILDERS = {
  chat: (chatId: string) => `${ROUTES.newChat}/${chatId}`,
  document: (documentId: string) => `${ROUTES.documents}/${documentId}`,
  // A new chat scoped to one document, optionally with the question pre-filled.
  askDocument: (documentId: string, question?: string) => {
    const params = new URLSearchParams({ [SEARCH_PARAMS.document]: documentId });
    if (question) params.set(SEARCH_PARAMS.question, question);
    return `${ROUTES.newChat}?${params.toString()}`;
  },
  // An auth page that sends the user back to `next` once they are signed in.
  withNext: (path: string, next: string) =>
    `${path}?${SEARCH_PARAMS.next}=${encodeURIComponent(next)}`,
} as const;
