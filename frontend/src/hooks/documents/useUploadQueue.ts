'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { UPLOAD_LABELS, UPLOAD_STATE, VERSION_CONFLICT_CHOICE } from '@/constants';
import type {
  DocumentItem,
  UploadItem,
  VersionConflict,
  VersionConflictChoice,
} from '@/types/document';
import { isAbortError } from '@/utils';
import { validateFile } from '@/utils/documents';
import { getErrorMessage } from '@/utils/errors';
import { useUploadDocument } from './useDocuments';

interface UseUploadQueueResult {
  items: UploadItem[];
  addFiles: (files: File[], targetDocumentId?: string) => Promise<void>;
  conflict: VersionConflict | null;
  dismiss: (key: string) => void;
}

function useUploadQueue(existingDocuments: DocumentItem[]): UseUploadQueueResult {
  const { mutateAsync: uploadDocument } = useUploadDocument();
  const [items, setItems] = useState<UploadItem[]>([]);
  const [conflict, setConflict] = useState<VersionConflict | null>(null);
  // A ref, not a dependency: addFiles loops across awaits and must see the latest list.
  const documentsRef = useRef(existingDocuments);
  useEffect(() => {
    documentsRef.current = existingDocuments;
  }, [existingDocuments]);

  const patchItem = (key: string, patch: Partial<UploadItem>) =>
    setItems((previous) =>
      previous.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );
  const removeItem = (key: string) =>
    setItems((previous) => previous.filter((item) => item.key !== key));

  // Resolves once the user answers the "already exists" dialog.
  const askConflict = (file: File, existing: DocumentItem) =>
    new Promise<VersionConflictChoice>((resolve) =>
      setConflict({
        file,
        existing,
        resolve: (choice) => {
          setConflict(null);
          resolve(choice);
        },
      }),
    );

  const uploadOne = useCallback(
    async (file: File, documentId?: string) => {
      const key = crypto.randomUUID();
      const controller = new AbortController();
      setItems((previous) => [
        ...previous,
        {
          key,
          name: file.name,
          size: file.size,
          progress: 0,
          state: UPLOAD_STATE.UPLOADING,
          abort: () => controller.abort(),
        },
      ]);
      try {
        const document = await uploadDocument({
          file,
          documentId,
          signal: controller.signal,
          onProgress: (fraction) => patchItem(key, { progress: Math.round(fraction * 100) }),
        });
        removeItem(key);
        toast.success(
          documentId
            ? UPLOAD_LABELS.uploadedVersion(document.latestVersion.versionNumber, document.name)
            : UPLOAD_LABELS.uploadedDocument(document.name),
        );
      } catch (error) {
        if (isAbortError(error)) {
          removeItem(key);
          return;
        }
        patchItem(key, {
          state: UPLOAD_STATE.ERROR,
          error: getErrorMessage(error, UPLOAD_LABELS.uploadFailed),
        });
      }
    },
    [uploadDocument],
  );

  // Files are handled one by one so each name conflict gets its own decision.
  const addFiles = useCallback(
    async (files: File[], targetDocumentId?: string) => {
      for (const file of files) {
        const problem = validateFile(file);
        if (problem) {
          toast.error(problem);
          continue;
        }
        if (targetDocumentId) {
          await uploadOne(file, targetDocumentId);
          continue;
        }
        const existing = documentsRef.current.find(
          (document) => document.name.toLowerCase() === file.name.toLowerCase(),
        );
        if (!existing) {
          void uploadOne(file);
          continue;
        }
        const choice = await askConflict(file, existing);
        if (choice === VERSION_CONFLICT_CHOICE.CANCEL) continue;
        await uploadOne(
          file,
          choice === VERSION_CONFLICT_CHOICE.NEW_VERSION ? existing.id : undefined,
        );
      }
    },
    [uploadOne],
  );

  return { items, addFiles, conflict, dismiss: removeItem };
}

export default useUploadQueue;
