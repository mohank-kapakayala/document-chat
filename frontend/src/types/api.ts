import type { z } from 'zod';

// Error envelope the Express API sends with every non-2xx response.
export interface ApiErrorBody {
  error?: { code?: string; message?: string };
}

export interface ApiFetchOptions<T> {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  // When given, the response is validated against it before it reaches a component.
  schema?: z.ZodType<T>;
}
