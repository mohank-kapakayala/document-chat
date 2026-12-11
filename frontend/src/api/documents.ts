import { z } from 'zod';
import {
  API_BASE_PATH,
  API_ERROR_CODE,
  API_ROUTES,
  DEFAULT_ERROR_MESSAGES,
  HTTP_STATUS,
} from '@/constants';
import type { ApiErrorBody } from '@/types/api';
import { documentSchema, type DocumentItem, type UploadDocumentRequest } from '@/types/document';
import { ApiError, notifyUnauthorized } from '@/utils/errors';
import { apiFetch } from './client';

const documentListSchema = z.array(documentSchema);

// Multipart upload over XHR, because fetch can't report upload progress.
function upload({ file, documentId, onProgress, signal }: UploadDocumentRequest) {
  return new Promise<DocumentItem>((resolve, reject) => {
    const request = new XMLHttpRequest();
    const form = new FormData();
    if (documentId) form.append('documentId', documentId);
    form.append('file', file);

    request.open('POST', `${API_BASE_PATH}${API_ROUTES.documents}`);
    request.withCredentials = true;
    request.responseType = 'json';
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(event.loaded / event.total);
    };
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) {
        const parsed = documentSchema.safeParse(request.response);
        if (parsed.success) resolve(parsed.data);
        else
          reject(
            new ApiError(
              request.status,
              API_ERROR_CODE.HTTP_ERROR,
              DEFAULT_ERROR_MESSAGES.requestFailed,
            ),
          );
        return;
      }
      const body = (request.response ?? {}) as ApiErrorBody;
      const code = body.error?.code ?? API_ERROR_CODE.HTTP_ERROR;
      if (request.status === HTTP_STATUS.UNAUTHORIZED && code === API_ERROR_CODE.UNAUTHENTICATED) {
        notifyUnauthorized();
      }
      reject(
        new ApiError(
          request.status,
          code,
          body.error?.message ?? DEFAULT_ERROR_MESSAGES.requestFailed,
        ),
      );
    };
    request.onerror = () =>
      reject(
        new ApiError(
          HTTP_STATUS.NETWORK_ERROR,
          API_ERROR_CODE.NETWORK_ERROR,
          DEFAULT_ERROR_MESSAGES.networkError,
        ),
      );
    request.onabort = () => reject(new DOMException('Upload cancelled', 'AbortError'));
    signal?.addEventListener('abort', () => request.abort(), { once: true });
    request.send(form);
  });
}

export const documentsApi = {
  list: (): Promise<DocumentItem[]> =>
    apiFetch(API_ROUTES.documents, { schema: documentListSchema }),
  get: (id: string): Promise<DocumentItem> =>
    apiFetch(API_ROUTES.document(id), { schema: documentSchema }),
  upload,
  retry: (id: string): Promise<DocumentItem> =>
    apiFetch(API_ROUTES.documentRetry(id), { method: 'POST', schema: documentSchema }),
  remove: (id: string): Promise<void> => apiFetch(API_ROUTES.document(id), { method: 'DELETE' }),
};
