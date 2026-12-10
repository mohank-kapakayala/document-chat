"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ChatSummary } from "@/lib/contracts";
import { chatStore } from "@/lib/data/local-store";

export const chatKeys = {
  all: ["chats"] as const,
  detail: (id: string) => ["chats", id] as const,
};

export function useChats() {
  return useQuery({
    queryKey: chatKeys.all,
    queryFn: chatStore.list,
  });
}

export function useChat(id: string) {
  return useQuery({
    queryKey: chatKeys.detail(id),
    queryFn: () => chatStore.get(id),
  });
}

export function useCreateChat() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: chatStore.create,
    onSuccess: (chat) => {
      qc.setQueryData(chatKeys.detail(chat.id), chat);
      qc.setQueryData<ChatSummary[]>(chatKeys.all, (prev) => [
        { id: chat.id, title: chat.title, updatedAt: chat.updatedAt },
        ...(prev ?? []),
      ]);
    },
  });
}

export function useUpdateChatScope(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (scopeDocumentIds: string[]) => chatStore.updateScope(id, scopeDocumentIds),
    onSuccess: (chat) => qc.setQueryData(chatKeys.detail(id), chat),
  });
}

export function useDeleteChat() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: chatStore.remove,
    onSuccess: (_v, id) => {
      qc.setQueryData<ChatSummary[]>(chatKeys.all, (prev) => prev?.filter((c) => c.id !== id));
      qc.removeQueries({ queryKey: chatKeys.detail(id) });
    },
  });
}

/**
 * Hand-off for the first question of a new chat: /chat creates the chat, stores
 * the question here, then navigates to /chat/[id], which sends it on mount.
 * Kept in memory only (never in the URL or storage).
 */
const pendingFirstMessages = new Map<string, string>();
export const pendingFirstMessage = {
  set: (chatId: string, content: string) => pendingFirstMessages.set(chatId, content),
  take: (chatId: string) => {
    const v = pendingFirstMessages.get(chatId);
    pendingFirstMessages.delete(chatId);
    return v;
  },
};
