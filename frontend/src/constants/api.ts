// Same-origin prefix that next.config.ts rewrites to the Express API.
export const API_BASE_PATH = '/api';

export const API_ROUTES = {
  me: '/auth/me',
  login: '/auth/login',
  signup: '/auth/signup',
  logout: '/auth/logout',
  account: '/auth/account',
  documents: '/documents',
  document: (documentId: string) => `/documents/${encodeURIComponent(documentId)}`,
  documentRetry: (documentId: string) => `/documents/${encodeURIComponent(documentId)}/retry`,
  chats: '/chats',
  chat: (chatId: string) => `/chats/${encodeURIComponent(chatId)}`,
  chatMessages: (chatId: string) => `/chats/${encodeURIComponent(chatId)}/messages`,
} as const;

export const QUERY_KEYS = {
  me: ['auth', 'me'] as const,
  documents: ['documents'] as const,
  document: (documentId: string) => ['documents', documentId] as const,
  chats: ['chats'] as const,
  chat: (chatId: string) => ['chats', chatId] as const,
} as const;

// Session cookie set by the Express API: `__Host-sid` when cookies are Secure
// (production), `sid` otherwise. Only its presence is checked on the frontend;
// the backend validates it.
export const SESSION_COOKIE_NAMES = ['__Host-sid', 'sid'] as const;
