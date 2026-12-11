// Client-side checks are for UX only; the server enforces the real limits.
export const UPLOAD_LIMITS = {
  maxBytes: 50 * 1024 * 1024,
  accept: {
    'application/pdf': ['.pdf'],
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
    'text/plain': ['.txt'],
    'text/markdown': ['.md'],
  } as Record<string, string[]>,
} as const;

export const ACCEPTED_EXTENSIONS = Object.values(UPLOAD_LIMITS.accept).flat();

// For <input accept>: both MIME types and extensions, since browsers differ on which they match.
export const ACCEPT_ATTRIBUTE = Object.entries(UPLOAD_LIMITS.accept)
  .flatMap(([mimeType, extensions]) => [mimeType, ...extensions])
  .join(',');
