'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { chatsApi } from '@/api/chats';
import { ANSWER_STATUS, CHAT_LABELS, MESSAGE_ROLE, QUERY_KEYS } from '@/constants';
import type { Chat, Message, StreamingAnswer } from '@/types/chat';

interface UseChatStreamResult {
  answer: StreamingAnswer | null;
  send: (content: string) => Promise<void>;
  stop: () => void;
  dismissError: () => void;
  isStreaming: boolean;
}

// Sends a question and consumes the streamed answer events
// (meta → token* → citations | no_answer → done). The user message is added
// optimistically; the chat is refetched once the stream settles.
function useChatStream(chatId: string): UseChatStreamResult {
  const queryClient = useQueryClient();
  const [answer, setAnswer] = useState<StreamingAnswer | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(false);

  // Abort the in-flight answer when the page really unmounts. React Strict Mode (on in
  // development) runs this cleanup and re-mounts straight away; aborting then would cancel
  // the first question of a new chat, which is sent on mount. So wait a tick and abort
  // only if the component didn't come back.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const controller = controllerRef.current;
      setTimeout(() => {
        if (!mountedRef.current) controller?.abort();
      }, 0);
    };
  }, []);

  const settle = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.chat(chatId) });
    await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.chats });
  }, [queryClient, chatId]);

  const send = useCallback(
    async (content: string) => {
      // One in-flight question at a time.
      if (controllerRef.current) return;
      const controller = new AbortController();
      controllerRef.current = controller;

      const optimisticMessage: Message = {
        id: `local-${crypto.randomUUID()}`,
        role: MESSAGE_ROLE.USER,
        content,
        citations: [],
        noAnswer: false,
        createdAt: new Date().toISOString(),
      };
      queryClient.setQueryData<Chat>(QUERY_KEYS.chat(chatId), (chat) => {
        if (!chat) return chat;
        // Retry of an unanswered question: the server reuses it, so don't show it twice.
        const last = chat.messages.at(-1);
        if (last?.role === MESSAGE_ROLE.USER && last.content === content) return chat;
        return { ...chat, messages: [...chat.messages, optimisticMessage] };
      });
      setAnswer({ content: '', citations: null, noAnswer: false, status: ANSWER_STATUS.STREAMING });

      try {
        for await (const streamEvent of chatsApi.ask(chatId, content, controller.signal)) {
          switch (streamEvent.event) {
            case 'token':
              setAnswer(
                (current) =>
                  current && { ...current, content: current.content + streamEvent.data.text },
              );
              break;
            case 'citations':
              setAnswer((current) => current && { ...current, citations: streamEvent.data });
              break;
            case 'no_answer':
              setAnswer((current) => current && { ...current, noAnswer: true, citations: [] });
              break;
            case 'error':
              setAnswer(
                (current) =>
                  current && {
                    ...current,
                    status: ANSWER_STATUS.ERROR,
                    error: streamEvent.data.message,
                  },
              );
              break;
          }
        }
        await settle();
        // A streamed error stays on screen (with Retry); anything else is now in the cached chat.
        setAnswer((current) => (current?.status === ANSWER_STATUS.ERROR ? current : null));
      } catch (error) {
        if (controller.signal.aborted) {
          await settle();
          setAnswer(null);
        } else {
          setAnswer((current) => ({
            content: current?.content ?? '',
            citations: current?.citations ?? [],
            noAnswer: false,
            status: ANSWER_STATUS.ERROR,
            error: error instanceof Error ? error.message : CHAT_LABELS.answerInterrupted,
          }));
        }
      } finally {
        controllerRef.current = null;
      }
    },
    [chatId, queryClient, settle],
  );

  const stop = useCallback(() => controllerRef.current?.abort(), []);
  const dismissError = useCallback(() => setAnswer(null), []);

  return {
    answer,
    send,
    stop,
    dismissError,
    isStreaming: answer?.status === ANSWER_STATUS.STREAMING,
  };
}

export default useChatStream;
