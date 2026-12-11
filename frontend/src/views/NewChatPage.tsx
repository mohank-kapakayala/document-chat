'use client';

import { FileUp, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { PageLoader } from '@/components/loaders/PageLoader';
import { Button } from '@/components/ui/Button';
import { NEW_CHAT_LABELS, ROUTE_BUILDERS, ROUTES, SEARCH_PARAMS } from '@/constants';
import { Composer } from '@/features/chat/Composer';
import { ScopePicker } from '@/features/chat/ScopePicker';
import { useCreateChat } from '@/hooks/chat/useChats';
import { useDocuments } from '@/hooks/documents/useDocuments';
import { isReady } from '@/utils/documents';
import { pendingFirstMessage } from '@/utils/pendingFirstMessage';

const MAX_SUGGESTIONS = 4;
const SUGGESTIONS_PER_DOCUMENT = 2;

export function NewChatPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: documents = [], isPending } = useDocuments();
  const { mutateAsync: createChat, isPending: isCreatingChat } = useCreateChat();

  // ?doc= preselects one document, ?q= pre-fills the question (from the document page).
  const preselectedDocumentId = searchParams.get(SEARCH_PARAMS.document);
  const initialQuestion = searchParams.get(SEARCH_PARAMS.question) ?? '';
  const [scope, setScope] = useState<string[]>(
    preselectedDocumentId ? [preselectedDocumentId] : [],
  );

  const hasAnyDocuments = documents.length > 0;
  const readyDocuments = documents.filter(isReady);
  const documentsInScope = scope.length
    ? readyDocuments.filter((document) => scope.includes(document.id))
    : readyDocuments;
  const suggestions = documentsInScope
    .flatMap((document) => document.suggestedQuestions.slice(0, SUGGESTIONS_PER_DOCUMENT))
    .slice(0, MAX_SUGGESTIONS);

  async function handleStartChat(question: string) {
    try {
      const chat = await createChat(scope);
      pendingFirstMessage.set(chat.id, question);
      router.push(ROUTE_BUILDERS.chat(chat.id));
    } catch {
      toast.error(NEW_CHAT_LABELS.startFailed);
    }
  }

  function getDisabledReason(): string | undefined {
    if (isCreatingChat) return NEW_CHAT_LABELS.startingChat;
    if (readyDocuments.length > 0) return undefined;
    return hasAnyDocuments ? NEW_CHAT_LABELS.waitingForProcessing : NEW_CHAT_LABELS.uploadToAsk;
  }

  const renderSuggestions = () => {
    if (readyDocuments.length === 0) {
      return <p className="mt-6 text-sm text-warning">{NEW_CHAT_LABELS.stillProcessing}</p>;
    }
    if (suggestions.length === 0) return null;
    return (
      <ul className="mt-8 grid gap-2 sm:grid-cols-2">
        {suggestions.map((question) => (
          <li key={question}>
            <button
              type="button"
              data-testid="suggested-question-btn"
              onClick={() => void handleStartChat(question)}
              disabled={isCreatingChat}
              className="h-full w-full rounded-xl border border-border bg-surface px-4 py-3 text-left text-sm hover:border-accent hover:bg-accent-soft disabled:opacity-50"
            >
              {question}
            </button>
          </li>
        ))}
      </ul>
    );
  };

  const renderContent = () => {
    if (!hasAnyDocuments) {
      return (
        <div className="max-w-md text-center">
          <FileUp className="mx-auto size-10 text-muted" aria-hidden />
          <h1 className="mt-4 text-xl font-semibold">{NEW_CHAT_LABELS.emptyTitle}</h1>
          <p className="mt-2 text-sm text-muted">{NEW_CHAT_LABELS.emptyDescription}</p>
          <Button asChild className="mt-6">
            <Link href={ROUTES.documents}>{NEW_CHAT_LABELS.uploadDocuments}</Link>
          </Button>
        </div>
      );
    }

    return (
      <div className="w-full max-w-2xl text-center">
        <h1 className="text-2xl font-semibold">{NEW_CHAT_LABELS.title}</h1>
        <p className="mt-2 flex items-center justify-center gap-1.5 text-sm text-muted">
          <ShieldCheck className="size-4" aria-hidden />
          {NEW_CHAT_LABELS.trustNote}
        </p>
        {renderSuggestions()}
      </div>
    );
  };

  if (isPending) {
    return <PageLoader label={NEW_CHAT_LABELS.loading} />;
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center justify-end border-b border-border px-4 py-2.5 sm:px-6">
        <ScopePicker documents={documents} value={scope} onChange={setScope} />
      </header>

      <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-4 py-10">
        {renderContent()}
      </div>

      <div className="px-4 pb-4 sm:px-6">
        <Composer
          key={initialQuestion}
          initialValue={initialQuestion}
          autoFocus
          onSend={(question) => void handleStartChat(question)}
          isStreaming={false}
          disabledReason={getDisabledReason()}
        />
      </div>
    </div>
  );
}
