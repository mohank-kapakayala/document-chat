import { CircleCheck, CircleX, Clock } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';
import { DOCUMENT_STATUS_LABELS, INGESTION_STATUS } from '@/constants';
import type { DocumentVersion } from '@/types/document';
import { cn } from '@/utils';

interface StatusBadgeProps {
  version: DocumentVersion;
}

// Status is always icon + text, never colour alone.
export function StatusBadge({ version }: StatusBadgeProps) {
  const { status, progress } = version;
  const isReady = status === INGESTION_STATUS.READY;
  const isFailed = status === INGESTION_STATUS.FAILED;
  const isQueued = status === INGESTION_STATUS.QUEUED;
  const isProcessing = status === INGESTION_STATUS.PARSING || status === INGESTION_STATUS.EMBEDDING;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium',
        isReady && 'bg-success-soft text-success',
        isFailed && 'bg-danger-soft text-danger',
        (isProcessing || isQueued) && 'bg-warning-soft text-warning',
      )}
    >
      {isReady && <CircleCheck className="size-3.5" aria-hidden />}
      {isFailed && <CircleX className="size-3.5" aria-hidden />}
      {isQueued && <Clock className="size-3.5" aria-hidden />}
      {isProcessing && <Spinner className="size-3.5" />}
      {DOCUMENT_STATUS_LABELS[status]}
      {isProcessing ? <span className="tabular-nums">{progress}%</span> : null}
    </span>
  );
}
