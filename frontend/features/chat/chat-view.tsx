"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useDocuments } from "@/features/documents/queries";
import { ApiError } from "@/lib/errors";
import type { Citation } from "@/lib/contracts";
import { Composer } from "./composer";
import { AssistantMessage, UserMessage } from "./messages";
import { pendingFirstMessage, useChat, useUpdateChatScope } from "./queries";
import { ScopePicker } from "./scope-picker";
import { SourcesPanel } from "./sources-panel";
import { useChatStream } from "./use-chat-stream";

const STREAMING_ID = "streaming";

export function ChatView({ chatId }: { chatId: string }) {
  const { data: chat, isPending, error } = useChat(chatId);
  const { data: documents = [] } = useDocuments();
  const updateScope = useUpdateChatScope(chatId);
  const { answer, send, stop, dismissError, isStreaming } = useChatStream(chatId);

  const [sources, setSources] = useState<{ messageId: string; index: number } | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const sentFirst = useRef(false);

  // Send the question handed over from the "new chat" screen exactly once.
  useEffect(() => {
    if (!chat || sentFirst.current) return;
    sentFirst.current = true;
    const first = pendingFirstMessage.take(chatId);
    if (first) void send(first);
  }, [chat, chatId, send]);

  // Screen readers get one announcement per answer, not every token.
  const wasStreaming = useRef(false);
  useEffect(() => {
    if (wasStreaming.current && !isStreaming) setAnnouncement("Answer ready.");
    wasStreaming.current = isStreaming;
  }, [isStreaming]);

  // Keep the newest content in view while the user is near the bottom.
  const messageCount = chat?.messages.length ?? 0;
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 160;
    if (nearBottom || isStreaming) el.scrollTo({ top: el.scrollHeight });
  }, [messageCount, answer?.content, isStreaming]);

  const panelCitations: Citation[] = useMemo(() => {
    if (!sources) return [];
    if (sources.messageId === STREAMING_ID) return answer?.citations ?? [];
    return chat?.messages.find((m) => m.id === sources.messageId)?.citations ?? [];
  }, [sources, chat, answer]);

  const readyDocs = documents.filter((d) => d.activeVersionId);
  const lastQuestion = [...(chat?.messages ?? [])].reverse().find((m) => m.role === "user")?.content;

  if (isPending) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Spinner label="Loading chat" className="size-5 text-muted" />
      </div>
    );
  }
  if (error || !chat) {
    const notFound = error instanceof ApiError && error.status === 404;
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="font-medium">{notFound ? "Chat not found" : "Couldn't load this chat"}</p>
        <Button asChild variant="secondary" size="sm">
          <Link href="/chat">Start a new chat</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-border px-4 py-2.5 sm:px-6">
          <h1 className="truncate text-sm font-medium">{chat.title}</h1>
          <ScopePicker
            documents={documents}
            value={chat.scopeDocumentIds}
            onChange={(ids) => updateScope.mutate(ids)}
            disabled={isStreaming}
          />
        </header>

        <div ref={scrollRef} className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6">
            {chat.messages.map((m) =>
              m.role === "user" ? (
                <UserMessage key={m.id} content={m.content} />
              ) : (
                <AssistantMessage
                  key={m.id}
                  content={m.content}
                  citations={m.citations}
                  noAnswer={m.noAnswer}
                  onCite={(index) => setSources({ messageId: m.id, index })}
                />
              ),
            )}
            {answer ? (
              <AssistantMessage
                content={answer.content}
                citations={answer.citations}
                noAnswer={answer.noAnswer}
                status={answer.status}
                error={answer.error}
                onCite={(index) => setSources({ messageId: STREAMING_ID, index })}
                onRetry={
                  lastQuestion
                    ? () => {
                        dismissError();
                        void send(lastQuestion);
                      }
                    : undefined
                }
              />
            ) : null}
          </div>
        </div>

        <div className="border-t border-border bg-background px-4 pb-4 pt-3 sm:px-6">
          <Composer
            onSend={(q) => void send(q)}
            onStop={stop}
            isStreaming={isStreaming}
            disabledReason={
              readyDocs.length === 0 ? "Upload a document and wait for it to be ready to ask questions." : undefined
            }
          />
        </div>
        <p aria-live="polite" className="sr-only">
          {announcement}
        </p>
      </div>

      {sources && panelCitations.length > 0 ? (
        <SourcesPanel
          citations={panelCitations}
          activeIndex={sources.index}
          onClose={() => setSources(null)}
        />
      ) : null}
    </div>
  );
}
