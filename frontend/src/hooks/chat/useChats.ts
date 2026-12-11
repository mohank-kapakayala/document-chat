'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { chatsApi } from '@/api/chats';
import { QUERY_KEYS } from '@/constants';
import type { ChatSummary } from '@/types/chat';

export function useChats() {
  return useQuery({
    queryKey: QUERY_KEYS.chats,
    queryFn: chatsApi.list,
  });
}

export function useChat(id: string) {
  return useQuery({
    queryKey: QUERY_KEYS.chat(id),
    queryFn: () => chatsApi.get(id),
  });
}

export function useCreateChat() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: chatsApi.create,
    onSuccess: (chat) => {
      queryClient.setQueryData(QUERY_KEYS.chat(chat.id), chat);
      queryClient.setQueryData<ChatSummary[]>(QUERY_KEYS.chats, (previous) => [
        { id: chat.id, title: chat.title, updatedAt: chat.updatedAt },
        ...(previous ?? []),
      ]);
    },
  });
}

export function useUpdateChatScope(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (scopeDocumentIds: string[]) => chatsApi.updateScope(id, scopeDocumentIds),
    onSuccess: (chat) => queryClient.setQueryData(QUERY_KEYS.chat(id), chat),
  });
}

export function useDeleteChat() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: chatsApi.remove,
    onSuccess: (_void, id) => {
      queryClient.setQueryData<ChatSummary[]>(QUERY_KEYS.chats, (previous) =>
        previous?.filter((chat) => chat.id !== id),
      );
      queryClient.removeQueries({ queryKey: QUERY_KEYS.chat(id) });
    },
  });
}
