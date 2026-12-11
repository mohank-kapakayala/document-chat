import { X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { UPLOAD_LABELS, UPLOAD_STATE } from '@/constants';
import type { UploadItem } from '@/types/document';
import { formatBytes } from '@/utils';

interface UploadQueueListProps {
  items: UploadItem[];
  onDismiss: (key: string) => void;
}

// One row per file being uploaded, with a progress bar or the error that stopped it.
export function UploadQueueList({ items, onDismiss }: UploadQueueListProps) {
  return (
    <ul className="space-y-2" aria-label={UPLOAD_LABELS.uploadsInProgress}>
      {items.map((item) => {
        const hasFailed = item.state === UPLOAD_STATE.ERROR;
        return (
          <li
            key={item.key}
            className="flex items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="truncate font-medium">{item.name}</span>
                <span className="shrink-0 text-xs tabular-nums text-muted">
                  {hasFailed ? '' : UPLOAD_LABELS.progress(item.progress, formatBytes(item.size))}
                </span>
              </div>
              {hasFailed ? (
                <p className="mt-0.5 text-xs text-danger">{item.error}</p>
              ) : (
                <div
                  className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-muted"
                  role="progressbar"
                  aria-valuenow={item.progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={UPLOAD_LABELS.uploading(item.name)}
                >
                  <div
                    className="h-full bg-accent transition-[width]"
                    style={{ width: `${item.progress}%` }}
                  />
                </div>
              )}
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              data-testid="upload-dismiss-btn"
              onClick={() => (hasFailed ? onDismiss(item.key) : item.abort())}
              aria-label={hasFailed ? UPLOAD_LABELS.dismiss : UPLOAD_LABELS.cancelUpload(item.name)}
            >
              <X />
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
