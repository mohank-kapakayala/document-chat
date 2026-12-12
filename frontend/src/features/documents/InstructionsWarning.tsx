import { TriangleAlert } from 'lucide-react';
import { INSTRUCTIONS_WARNING_LABELS } from '@/constants';
import { cn } from '@/utils';

interface InstructionsWarningProps {
  // compact: a one-line badge for the documents list; otherwise a full notice.
  compact?: boolean;
  className?: string;
}

// Shown when a document's text tries to instruct an AI. Such text is never obeyed;
// this tells the user that someone tried, so they can judge the document's source.
export function InstructionsWarning({ compact = false, className }: InstructionsWarningProps) {
  if (compact) {
    return (
      <p
        className={cn('flex items-center gap-1 text-xs text-warning', className)}
        title={INSTRUCTIONS_WARNING_LABELS.body}
      >
        <TriangleAlert className="size-3.5 shrink-0" aria-hidden />
        {INSTRUCTIONS_WARNING_LABELS.badge}
      </p>
    );
  }
  return (
    <div role="note" className={cn('flex gap-3 rounded-xl bg-warning-soft p-4 text-sm', className)}>
      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
      <div>
        <p className="font-medium text-warning">{INSTRUCTIONS_WARNING_LABELS.title}</p>
        <p className="mt-1 text-muted">{INSTRUCTIONS_WARNING_LABELS.body}</p>
      </div>
    </div>
  );
}
