"use client";

import { FileUp, X } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { Button } from "@/components/ui/button";
import { UPLOAD_LIMITS } from "@/lib/contracts";
import { cn, formatBytes } from "@/lib/utils";
import type { UploadItem } from "./use-upload-queue";

const ACCEPT = Object.entries(UPLOAD_LIMITS.accept)
  .flatMap(([mime, exts]) => [mime, ...exts])
  .join(",");

export function UploadDropzone({
  onFiles,
  items,
  onDismiss,
}: {
  onFiles: (files: File[]) => void;
  items: UploadItem[];
  onDismiss: (key: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length) onFiles(files);
  }

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-surface px-6 py-8 text-center transition-colors",
          dragging && "border-accent bg-accent-soft",
        )}
      >
        <FileUp className="size-6 text-muted" aria-hidden />
        <p className="text-sm">
          <span className="font-medium">Drop files here</span> or{" "}
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-ring"
          >
            browse
          </button>
        </p>
        <p className="text-xs text-muted">
          PDF, DOCX, TXT or Markdown · up to {formatBytes(UPLOAD_LIMITS.maxBytes)} each
        </p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPT}
          className="sr-only"
          aria-label="Choose files to upload"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = ""; // allow re-selecting the same file
            if (files.length) onFiles(files);
          }}
        />
      </div>

      {items.length > 0 ? (
        <ul className="space-y-2" aria-label="Uploads in progress">
          {items.map((item) => (
            <li
              key={item.key}
              className="flex items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="truncate font-medium">{item.name}</span>
                  <span className="shrink-0 text-xs tabular-nums text-muted">
                    {item.state === "error" ? "" : `${item.progress}% of ${formatBytes(item.size)}`}
                  </span>
                </div>
                {item.state === "error" ? (
                  <p className="mt-0.5 text-xs text-danger">{item.error}</p>
                ) : (
                  <div
                    className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-muted"
                    role="progressbar"
                    aria-valuenow={item.progress}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`Uploading ${item.name}`}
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
                onClick={() => (item.state === "error" ? onDismiss(item.key) : item.abort())}
                aria-label={item.state === "error" ? "Dismiss" : `Cancel upload of ${item.name}`}
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
