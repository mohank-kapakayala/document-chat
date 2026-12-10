"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { DocumentItem } from "@/lib/contracts";
import { documentStore } from "@/lib/data/local-store";

export const documentKeys = {
  all: ["documents"] as const,
  detail: (id: string) => ["documents", id] as const,
};

export const isProcessing = (d: DocumentItem) =>
  d.latestVersion.status !== "ready" && d.latestVersion.status !== "failed";

/** Poll only while something is processing; stop as soon as everything settles. */
const pollWhileProcessing = (docs: DocumentItem[] | undefined) =>
  docs?.some(isProcessing) ? 1500 : false;

export function useDocuments() {
  return useQuery({
    queryKey: documentKeys.all,
    queryFn: documentStore.list,
    refetchInterval: (q) => pollWhileProcessing(q.state.data),
  });
}

export function useDocument(id: string) {
  return useQuery({
    queryKey: documentKeys.detail(id),
    queryFn: () => documentStore.get(id),
    refetchInterval: (q) => pollWhileProcessing(q.state.data ? [q.state.data] : undefined),
  });
}

export function useUploadDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: documentStore.upload,
    onSuccess: (doc) => {
      qc.setQueryData<DocumentItem[]>(documentKeys.all, (prev) => [
        doc,
        ...(prev ?? []).filter((d) => d.id !== doc.id),
      ]);
      qc.setQueryData(documentKeys.detail(doc.id), doc);
    },
  });
}

export function useRetryDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: documentStore.retry,
    onSuccess: () => qc.invalidateQueries({ queryKey: documentKeys.all }),
  });
}

export function useDeleteDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: documentStore.remove,
    onSuccess: (_void, id) => {
      // Gone everywhere: list, detail, and any open chat showing its citations.
      qc.setQueryData<DocumentItem[]>(documentKeys.all, (prev) => prev?.filter((d) => d.id !== id));
      qc.removeQueries({ queryKey: documentKeys.detail(id) });
      qc.invalidateQueries({ queryKey: ["chats"] });
    },
  });
}
