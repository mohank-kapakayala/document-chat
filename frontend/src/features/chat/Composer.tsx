'use client';

import { ArrowUp, Square } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { COMPOSER_LABELS } from '@/constants';

const MAX_LENGTH = 2000;
// Auto-grows up to roughly 8 lines, then scrolls.
const MAX_HEIGHT_PX = 200;

interface ComposerProps {
  onSend: (content: string) => void;
  onStop?: () => void;
  isStreaming: boolean;
  // When set, sending is disabled and this explains why.
  disabledReason?: string;
  initialValue?: string;
  autoFocus?: boolean;
}

export function Composer({
  onSend,
  onStop,
  isStreaming,
  disabledReason,
  initialValue = '',
  autoFocus,
}: ComposerProps) {
  const [value, setValue] = useState(initialValue);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const trimmed = value.trim();
  const isTooLong = value.length > MAX_LENGTH;
  const canSend = Boolean(trimmed) && !isStreaming && !disabledReason && !isTooLong;

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, MAX_HEIGHT_PX)}px`;
  }, [value]);

  function handleSubmit(event?: FormEvent) {
    event?.preventDefault();
    if (!canSend) return;
    onSend(trimmed);
    setValue('');
  }

  // Enter sends, Shift+Enter adds a line; IME composition keeps Enter for itself.
  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      handleSubmit();
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto w-full max-w-3xl">
      <div className="flex items-end gap-2 rounded-2xl border border-border bg-surface p-2 shadow-sm focus-within:border-accent">
        <label htmlFor="composer" className="sr-only">
          {COMPOSER_LABELS.inputLabel}
        </label>
        <textarea
          id="composer"
          ref={textareaRef}
          rows={1}
          value={value}
          autoFocus={autoFocus}
          maxLength={MAX_LENGTH + 100}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={disabledReason ?? COMPOSER_LABELS.placeholder}
          disabled={Boolean(disabledReason)}
          data-testid="composer-input"
          className="max-h-[200px] flex-1 resize-none bg-transparent px-2 py-2 text-[0.9375rem] placeholder:text-muted focus:outline-none disabled:cursor-not-allowed"
        />
        {isStreaming ? (
          <Button
            type="button"
            size="icon"
            variant="secondary"
            onClick={onStop}
            data-testid="composer-stop-btn"
            aria-label={COMPOSER_LABELS.stop}
          >
            <Square className="fill-current" />
          </Button>
        ) : (
          <Button
            type="submit"
            size="icon"
            disabled={!canSend}
            data-testid="composer-send-btn"
            aria-label={COMPOSER_LABELS.send}
          >
            <ArrowUp />
          </Button>
        )}
      </div>
      <p className="mt-2 text-center text-xs text-muted">
        {isTooLong ? COMPOSER_LABELS.tooLong(MAX_LENGTH) : COMPOSER_LABELS.hint}
      </p>
    </form>
  );
}
