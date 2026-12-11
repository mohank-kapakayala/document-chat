'use client';

import { FileUp } from 'lucide-react';
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { ACCEPT_ATTRIBUTE, UPLOAD_LABELS, UPLOAD_LIMITS } from '@/constants';
import type { UploadItem } from '@/types/document';
import { cn, formatBytes } from '@/utils';
import { UploadQueueList } from './UploadQueueList';

interface UploadDropzoneProps {
  onFiles: (files: File[]) => void;
  items: UploadItem[];
  onDismiss: (key: string) => void;
}

export function UploadDropzone({ onFiles, items, onDismiss }: UploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  function handleDragOver(event: DragEvent) {
    event.preventDefault();
    setIsDragging(true);
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault();
    setIsDragging(false);
    const files = Array.from(event.dataTransfer.files);
    if (files.length) onFiles(files);
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    // Reset so re-selecting the same file fires change again.
    event.target.value = '';
    if (files.length) onFiles(files);
  }

  return (
    <div className="space-y-3">
      <div
        onDragOver={handleDragOver}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={cn(
          'flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-surface px-6 py-8 text-center transition-colors',
          isDragging && 'border-accent bg-accent-soft',
        )}
      >
        <FileUp className="size-6 text-muted" aria-hidden />
        <p className="text-sm">
          <span className="font-medium">{UPLOAD_LABELS.dropHere}</span>
          {UPLOAD_LABELS.or}
          <button
            type="button"
            data-testid="upload-browse-btn"
            onClick={() => inputRef.current?.click()}
            className="font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-ring"
          >
            {UPLOAD_LABELS.browse}
          </button>
        </p>
        <p className="text-xs text-muted">
          {UPLOAD_LABELS.acceptedTypes(formatBytes(UPLOAD_LIMITS.maxBytes))}
        </p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPT_ATTRIBUTE}
          className="sr-only"
          aria-label={UPLOAD_LABELS.chooseFiles}
          onChange={handleFileChange}
        />
      </div>

      {items.length > 0 ? <UploadQueueList items={items} onDismiss={onDismiss} /> : null}
    </div>
  );
}
