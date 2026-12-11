'use client';

import { CircleExclamationPoint, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ANSWER_STATUS, ASSISTANT_MESSAGE_LABELS, COMMON_LABELS } from '@/constants';
import type { AnswerStatus, Citation } from '@/types/chat';
import { AnswerMarkdown } from './AnswerMarkdown';
import { MessageSourceList } from './MessageSourceList';
import { NoAnswerMessage } from './NoAnswerMessage';

interface AssistantMessageProps {
  content: string;
  // null while streaming, before the `citations` event arrives.
  citations: Citation[] | null;
  noAnswer: boolean;
  status?: AnswerStatus;
  error?: string;
  onCite: (index: number) => void;
  onRetry?: () => void;
}

export function AssistantMessage({
  content,
  citations,
  noAnswer,
  status = ANSWER_STATUS.COMPLETE,
  error,
  onCite,
  onRetry,
}: AssistantMessageProps) {
  if (noAnswer) {
    return <NoAnswerMessage content={content} />;
  }

  const isStreaming = status === ANSWER_STATUS.STREAMING;
  // Only sources the answer text actually refers to get a button.
  const visibleCitations =
    citations?.filter((citation) => content.includes(`[${citation.index}]`)) ?? [];
  // Answers with no citations are flagged, since every claim should be traceable.
  const hasNoSources =
    status === ANSWER_STATUS.COMPLETE && citations?.length === 0 && Boolean(content);

  const renderBody = () => {
    if (content) {
      return <AnswerMarkdown content={content} citations={citations} onCite={onCite} />;
    }
    if (isStreaming) {
      return (
        <p className="flex items-center gap-2 text-sm text-muted">
          <span className="inline-flex gap-1" aria-hidden>
            <span className="size-1.5 animate-pulse rounded-full bg-muted" />
            <span className="size-1.5 animate-pulse rounded-full bg-muted [animation-delay:150ms]" />
            <span className="size-1.5 animate-pulse rounded-full bg-muted [animation-delay:300ms]" />
          </span>
          {ASSISTANT_MESSAGE_LABELS.searching}
        </p>
      );
    }
    return null;
  };

  return (
    <div className="min-w-0">
      {renderBody()}

      {isStreaming && content ? (
        <span
          className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-foreground align-middle"
          aria-hidden
        />
      ) : null}

      {status === ANSWER_STATUS.ERROR ? (
        <div
          role="alert"
          className="mt-3 flex items-center gap-3 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger"
        >
          <CircleExclamationPoint className="size-4 shrink-0" aria-hidden />
          <span className="flex-1">
            {content ? ASSISTANT_MESSAGE_LABELS.interrupted : ''}
            {error ?? ASSISTANT_MESSAGE_LABELS.failed}
          </span>
          {onRetry ? (
            <Button variant="secondary" size="sm" onClick={onRetry} data-testid="answer-retry-btn">
              <RefreshCw /> {COMMON_LABELS.retry}
            </Button>
          ) : null}
        </div>
      ) : null}

      {hasNoSources ? (
        <p className="mt-3 text-xs text-warning">{ASSISTANT_MESSAGE_LABELS.noSources}</p>
      ) : null}

      {visibleCitations.length > 0 && !isStreaming ? (
        <MessageSourceList citations={visibleCitations} onCite={onCite} />
      ) : null}
    </div>
  );
}
