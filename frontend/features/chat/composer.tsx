"use client";

import { ArrowUp, Square } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";

const MAX_LENGTH = 2000;

export function Composer({
  onSend,
  onStop,
  isStreaming,
  disabledReason,
  initialValue = "",
  autoFocus,
}: {
  onSend: (content: string) => void;
  onStop?: () => void;
  isStreaming: boolean;
  /** When set, sending is disabled and this explains why. */
  disabledReason?: string;
  initialValue?: string;
  autoFocus?: boolean;
}) {
  const [value, setValue] = useState(initialValue);
  const ref = useRef<HTMLTextAreaElement>(null);
  const trimmed = value.trim();
  const canSend = !!trimmed && !isStreaming && !disabledReason && value.length <= MAX_LENGTH;

  // Auto-grow up to ~8 lines.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [value]);

  function submit(e?: FormEvent) {
    e?.preventDefault();
    if (!canSend) return;
    onSend(trimmed);
    setValue("");
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto w-full max-w-3xl">
      <div className="flex items-end gap-2 rounded-2xl border border-border bg-surface p-2 shadow-sm focus-within:border-accent">
        <label htmlFor="composer" className="sr-only">
          Ask a question about your documents
        </label>
        <textarea
          id="composer"
          ref={ref}
          rows={1}
          value={value}
          autoFocus={autoFocus}
          maxLength={MAX_LENGTH + 100}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={disabledReason ?? "Ask about your documents…"}
          disabled={!!disabledReason}
          className="max-h-[200px] flex-1 resize-none bg-transparent px-2 py-2 text-[0.9375rem] placeholder:text-muted focus:outline-none disabled:cursor-not-allowed"
        />
        {isStreaming ? (
          <Button type="button" size="icon" variant="secondary" onClick={onStop} aria-label="Stop answering">
            <Square className="fill-current" />
          </Button>
        ) : (
          <Button type="submit" size="icon" disabled={!canSend} aria-label="Send question">
            <ArrowUp />
          </Button>
        )}
      </div>
      <p className="mt-2 text-center text-xs text-muted">
        {value.length > MAX_LENGTH
          ? `Questions are limited to ${MAX_LENGTH} characters.`
          : "Answers come only from your documents, with sources. Enter to send, Shift+Enter for a new line."}
      </p>
    </form>
  );
}
