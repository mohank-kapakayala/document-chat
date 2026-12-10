"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Chat, Citation, Message } from "@/lib/contracts";
import { chatStore } from "@/lib/data/local-store";
import { chatKeys } from "./queries";

export interface StreamingAnswer {
  content: string;
  /** null until the server sends the `citations` event */
  citations: Citation[] | null;
  noAnswer: boolean;
  status: "streaming" | "error" | "stopped";
  error?: string;
}

/**
 * Sends a question and consumes the streamed answer events
 * (meta → token* → citations | no_answer → done). The user message is added
 * optimistically; the chat is refetched once the stream settles.
 */
export function useChatStream(chatId: string) {
  const qc = useQueryClient();
  const [answer, setAnswer] = useState<StreamingAnswer | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const settle = useCallback(async () => {
    await qc.invalidateQueries({ queryKey: chatKeys.detail(chatId) });
    await qc.invalidateQueries({ queryKey: chatKeys.all });
  }, [qc, chatId]);

  const send = useCallback(
    async (content: string) => {
      if (controllerRef.current) return; // one in-flight question at a time
      const controller = new AbortController();
      controllerRef.current = controller;

      const optimistic: Message = {
        id: `local-${crypto.randomUUID()}`,
        role: "user",
        content,
        citations: [],
        noAnswer: false,
        createdAt: new Date().toISOString(),
      };
      qc.setQueryData<Chat>(chatKeys.detail(chatId), (chat) =>
        chat ? { ...chat, messages: [...chat.messages, optimistic] } : chat,
      );
      setAnswer({ content: "", citations: null, noAnswer: false, status: "streaming" });

      try {
        for await (const evt of chatStore.ask(chatId, content, controller.signal)) {
          switch (evt.event) {
            case "token":
              setAnswer((a) => a && { ...a, content: a.content + evt.data.text });
              break;
            case "citations":
              setAnswer((a) => a && { ...a, citations: evt.data });
              break;
            case "no_answer":
              setAnswer((a) => a && { ...a, noAnswer: true, citations: [] });
              break;
            case "error":
              setAnswer((a) => a && { ...a, status: "error", error: evt.data.message });
              break;
          }
        }
        await settle();
        setAnswer((a) => (a?.status === "error" ? a : null));
      } catch (err) {
        if (controller.signal.aborted) {
          await settle();
          setAnswer(null);
        } else {
          setAnswer((a) => ({
            content: a?.content ?? "",
            citations: a?.citations ?? [],
            noAnswer: false,
            status: "error",
            error: err instanceof Error ? err.message : "The answer was interrupted.",
          }));
        }
      } finally {
        controllerRef.current = null;
      }
    },
    [chatId, qc, settle],
  );

  const stop = useCallback(() => controllerRef.current?.abort(), []);
  const dismissError = useCallback(() => setAnswer(null), []);

  return { answer, send, stop, dismissError, isStreaming: answer?.status === "streaming" };
}
