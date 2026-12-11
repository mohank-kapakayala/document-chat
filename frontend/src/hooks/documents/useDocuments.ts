'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { documentStore } from '@/api/localStore';
import { QUERY_KEYS } from '@/constants';
import type { DocumentItem } from '@/types/document';
import { isProcessing } from '@/utils/documents';

const POLL_INTERVAL_MS = 1500;

// Poll only while something is processing; stop as soon as everything settles.
function pollWhileProcessing(documents: DocumentItem[] | undefined): number | false {
  return documents?.some(isProcessing) ? POLL_INTERVAL_MS : false;
}

export function useDocuments() {
  return useQuery({
    queryKey: QUERY_KEYS.documents,
    queryFn: documentStore.list,
    refetchInterval: (query) => pollWhileProcessing(query.state.data),
  });
}

export function useDocument(id: string) {
  return useQuery({
    queryKey: QUERY_KEYS.document(id),
    queryFn: () => documentStore.get(id),
    refetchInterval: (query) =>
      pollWhileProcessing(query.state.data ? [query.state.data] : undefined),
  });
}

export function useUploadDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: documentStore.upload,
    onSuccess: (document) => {
      queryClient.setQueryData<DocumentItem[]>(QUERY_KEYS.documents, (previous) => [
        document,
        ...(previous ?? []).filter((existing) => existing.id !== document.id),
      ]);
      queryClient.setQueryData(QUERY_KEYS.document(document.id), document);
    },
  });
}

export function useRetryDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: documentStore.retry,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.documents }),
  });
}

export function useDeleteDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: documentStore.remove,
    onSuccess: (_void, id) => {
      // Gone everywhere: list, detail, and any open chat showing its citations.
      queryClient.setQueryData<DocumentItem[]>(QUERY_KEYS.documents, (previous) =>
        previous?.filter((document) => document.id !== id),
      );
      queryClient.removeQueries({ queryKey: QUERY_KEYS.document(id) });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.chats });
    },
  });
}
