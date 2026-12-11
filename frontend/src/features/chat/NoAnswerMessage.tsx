import { Info } from 'lucide-react';
import { ASSISTANT_MESSAGE_LABELS } from '@/constants';

interface NoAnswerMessageProps {
  content: string;
}

// "Not found" is an expected, honest outcome: calm styling, not an error.
export function NoAnswerMessage({ content }: NoAnswerMessageProps) {
  return (
    <div className="flex gap-3 rounded-xl border border-border bg-surface-muted px-4 py-3 text-[0.9375rem]">
      <Info className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
      <div>
        <p>{content || ASSISTANT_MESSAGE_LABELS.noAnswer}</p>
        <p className="mt-1 text-sm text-muted">{ASSISTANT_MESSAGE_LABELS.noAnswerHint}</p>
      </div>
    </div>
  );
}
