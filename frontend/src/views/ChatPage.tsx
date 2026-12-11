'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PageLoader } from '@/components/loaders/PageLoader';
import { Button } from '@/components/ui/Button';
import { CHAT_LABELS, MESSAGE_ROLE, ROUTES } from '@/constants';
import { AssistantMessage } from '@/features/chat/AssistantMessage';
import { Composer } from '@/features/chat/Composer';
import { ScopePicker } from '@/features/chat/ScopePicker';
import { SourcesPanel } from '@/features/chat/SourcesPanel';
import { UserMessage } from '@/features/chat/UserMessage';
import useChatStream from '@/hooks/chat/useChatStream';
import { useChat, useUpdateChatScope } from '@/hooks/chat/useChats';
import { useDocuments } from '@/hooks/documents/useDocuments';
import type { Citation, SourcesSelection } from '@/types/chat';
import { isReady } from '@/utils/documents';
import { isNotFoundError } from '@/utils/errors';
import { pendingFirstMessage } from '@/utils/pendingFirstMessage';

// Sources-panel key for the answer still streaming, which has no message id yet.
const STREAMING_MESSAGE_ID = 'streaming';
// Within this many px of the bottom, new content keeps the view pinned to it.
const STICK_TO_BOTTOM_PX = 160;

interface ChatPageProps {
  chatId: string;
}

export function ChatPage({ chatId }: ChatPageProps) {
  const { data: chat, isPending, error } = useChat(chatId);
  const { data: documents = [] } = useDocuments();
  const { mutate: updateScope } = useUpdateChatScope(chatId);
  const { answer, send, stop, dismissError, isStreaming } = useChatStream(chatId);

  const [sources, setSources] = useState<SourcesSelection | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const hasSentFirstMessage = useRef(false);
  const wasStreaming = useRef(false);

  // Send the question handed over from the "new chat" screen exactly once.
  useEffect(() => {
    if (!chat || hasSentFirstMessage.current) return;
    hasSentFirstMessage.current = true;
    const firstMessage = pendingFirstMessage.take(chatId);
    if (firstMessage) void send(firstMessage);
  }, [chat, chatId, send]);

  // Screen readers get one announcement per answer, not every token.
  useEffect(() => {
    if (wasStreaming.current && !isStreaming) setAnnouncement(CHAT_LABELS.answerReady);
    wasStreaming.current = isStreaming;
  }, [isStreaming]);

  // Keep the newest content in view while the user is near the bottom.
  const messageCount = chat?.messages.length ?? 0;
  useEffect(() => {
    const scrollContainer = scrollRef.current;
    if (!scrollContainer) return;
    const isNearBottom =
      scrollContainer.scrollHeight - scrollContainer.scrollTop - scrollContainer.clientHeight <
      STICK_TO_BOTTOM_PX;
    if (isNearBottom || isStreaming)
      scrollContainer.scrollTo({ top: scrollContainer.scrollHeight });
  }, [messageCount, answer?.content, isStreaming]);

  const panelCitations: Citation[] = useMemo(() => {
    if (!sources) return [];
    if (sources.messageId === STREAMING_MESSAGE_ID) return answer?.citations ?? [];
    return chat?.messages.find((message) => message.id === sources.messageId)?.citations ?? [];
  }, [sources, chat, answer]);

  if (isPending) {
    return <PageLoader label={CHAT_LABELS.loading} />;
  }

  if (error || !chat) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="font-medium">
          {isNotFoundError(error) ? CHAT_LABELS.notFound : CHAT_LABELS.loadFailed}
        </p>
        <Button asChild variant="secondary" size="sm">
          <Link href={ROUTES.newChat}>{CHAT_LABELS.startNewChat}</Link>
        </Button>
      </div>
    );
  }

  const hasReadyDocuments = documents.some(isReady);
  const lastQuestion = chat.messages.findLast(
    (message) => message.role === MESSAGE_ROLE.USER,
  )?.content;

  function handleRetry() {
    if (!lastQuestion) return;
    dismissError();
    void send(lastQuestion);
  }

  return (
    <div className="flex min-h-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-border px-4 py-2.5 sm:px-6">
          <h1 className="truncate text-sm font-medium">{chat.title}</h1>
          <ScopePicker
            documents={documents}
            value={chat.scopeDocumentIds}
            onChange={(ids) => updateScope(ids)}
            disabled={isStreaming}
          />
        </header>

        <div ref={scrollRef} className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6">
            {chat.messages.map((message) =>
              message.role === MESSAGE_ROLE.USER ? (
                <UserMessage key={message.id} content={message.content} />
              ) : (
                <AssistantMessage
                  key={message.id}
                  content={message.content}
                  citations={message.citations}
                  noAnswer={message.noAnswer}
                  onCite={(index) => setSources({ messageId: message.id, index })}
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
                onCite={(index) => setSources({ messageId: STREAMING_MESSAGE_ID, index })}
                onRetry={lastQuestion ? handleRetry : undefined}
              />
            ) : null}
          </div>
        </div>

        <div className="border-t border-border bg-background px-4 pb-4 pt-3 sm:px-6">
          <Composer
            onSend={(question) => void send(question)}
            onStop={stop}
            isStreaming={isStreaming}
            disabledReason={hasReadyDocuments ? undefined : CHAT_LABELS.noReadyDocuments}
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
