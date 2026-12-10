"use client";

import { CircleExclamationPoint, Info, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Citation } from "@/lib/contracts";
import { cn } from "@/lib/utils";
import { AnswerMarkdown } from "./answer-markdown";
import { citationLabel } from "./citation-chip";

export function UserMessage({ content }: { content: string }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-accent-soft px-4 py-2.5 text-[0.9375rem]">
        {content}
      </div>
    </div>
  );
}

interface AssistantMessageProps {
  content: string;
  citations: Citation[] | null;
  noAnswer: boolean;
  status?: "complete" | "streaming" | "error" | "stopped";
  error?: string;
  onCite: (index: number) => void;
  onRetry?: () => void;
}

export function AssistantMessage({
  content,
  citations,
  noAnswer,
  status = "complete",
  error,
  onCite,
  onRetry,
}: AssistantMessageProps) {
  // "Not found" is an expected, honest outcome: calm styling, not an error.
  if (noAnswer) {
    return (
      <div className="flex gap-3 rounded-xl border border-border bg-surface-muted px-4 py-3 text-[0.9375rem]">
        <Info className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
        <div>
          <p>{content || "I couldn't find this in your documents."}</p>
          <p className="mt-1 text-sm text-muted">
            Try rephrasing, or check that the right documents are in this chat&apos;s scope.
          </p>
        </div>
      </div>
    );
  }

  const streaming = status === "streaming";
  const visibleCitations = citations?.filter((c) => content.includes(`[${c.index}]`)) ?? [];

  return (
    <div className="min-w-0">
      {content ? (
        <AnswerMarkdown content={content} citations={citations} onCite={onCite} />
      ) : streaming ? (
        <p className="flex items-center gap-2 text-sm text-muted">
          <span className="inline-flex gap-1" aria-hidden>
            <span className="size-1.5 animate-pulse rounded-full bg-muted" />
            <span className="size-1.5 animate-pulse rounded-full bg-muted [animation-delay:150ms]" />
            <span className="size-1.5 animate-pulse rounded-full bg-muted [animation-delay:300ms]" />
          </span>
          Searching your documents…
        </p>
      ) : null}

      {streaming && content ? (
        <span className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-foreground align-middle" aria-hidden />
      ) : null}

      {status === "error" ? (
        <div
          role="alert"
          className="mt-3 flex items-center gap-3 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger"
        >
          <CircleExclamationPoint className="size-4 shrink-0" aria-hidden />
          <span className="flex-1">
            {content ? "The answer was interrupted. " : ""}
            {error ?? "Something went wrong."}
          </span>
          {onRetry ? (
            <Button variant="secondary" size="sm" onClick={onRetry}>
              <RefreshCw /> Retry
            </Button>
          ) : null}
        </div>
      ) : null}

      {/* Answers with no citations are flagged, since every claim should be traceable. */}
      {status === "complete" && citations && citations.length === 0 && content ? (
        <p className="mt-3 text-xs text-warning">
          No sources were attached to this answer. Treat it with caution.
        </p>
      ) : null}

      {visibleCitations.length > 0 && !streaming ? (
        <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Sources">
          {visibleCitations.map((c) => (
            <button
              key={c.index}
              type="button"
              onClick={() => onCite(c.index)}
              className={cn(
                "inline-flex max-w-full items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:border-accent hover:bg-accent-soft",
                c.status === "deleted" && "text-muted",
              )}
            >
              <span className="font-mono font-medium text-accent">{c.index}</span>
              <span className="truncate">
                {c.status === "deleted" ? "Source deleted" : citationLabel(c)}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
