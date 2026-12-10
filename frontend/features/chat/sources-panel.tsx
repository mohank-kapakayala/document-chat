"use client";

import { ExternalLink, FileX, Quote, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import type { Citation } from "@/lib/contracts";
import { cn } from "@/lib/utils";

/**
 * Shows the exact passages behind an answer. On large screens it's a side
 * panel; below lg it's a bottom sheet.
 */
export function SourcesPanel({
  citations,
  activeIndex,
  onClose,
}: {
  citations: Citation[];
  activeIndex: number | null;
  onClose: () => void;
}) {
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    if (activeIndex == null) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
    el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    el?.focus({ preventScroll: true });
  }, [activeIndex, citations]);

  return (
    <aside
      aria-label="Sources"
      className="fixed inset-x-0 bottom-0 z-40 flex max-h-[60vh] flex-col rounded-t-2xl border-t border-border bg-surface shadow-2xl lg:static lg:z-auto lg:max-h-none lg:w-96 lg:shrink-0 lg:rounded-none lg:border-l lg:border-t-0 lg:shadow-none"
    >
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold">Sources</h2>
        <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close sources">
          <X />
        </Button>
      </div>
      <ol ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-4">
        {citations.map((c) => {
          const deleted = c.status === "deleted";
          return (
            <li
              key={c.index}
              data-index={c.index}
              tabIndex={-1}
              className={cn(
                "rounded-xl border border-border p-3 outline-none transition-colors",
                c.index === activeIndex && "border-accent ring-2 ring-accent/20",
              )}
            >
              <div className="flex items-start gap-2">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded bg-accent-soft font-mono text-[0.7rem] font-medium text-accent">
                  {c.index}
                </span>
                <div className="min-w-0 flex-1">
                  {deleted ? (
                    <p className="flex items-center gap-1.5 text-sm text-muted">
                      <FileX className="size-4" aria-hidden /> Source deleted
                    </p>
                  ) : (
                    <>
                      <p className="truncate text-sm font-medium">{c.documentName}</p>
                      <p className="font-mono text-xs text-muted">
                        v{c.versionNumber}
                        {c.page ? ` · page ${c.page}` : ""}
                      </p>
                    </>
                  )}
                </div>
              </div>
              {!deleted ? (
                <>
                  <blockquote className="mt-3 flex gap-2 border-l-2 border-accent/40 pl-3 text-sm leading-relaxed">
                    <Quote className="mt-0.5 size-3.5 shrink-0 text-muted" aria-hidden />
                    <span className="whitespace-pre-wrap">{c.snippet}</span>
                  </blockquote>
                  <Link
                    href={`/documents/${c.documentId}`}
                    className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                  >
                    Open document <ExternalLink className="size-3" />
                  </Link>
                </>
              ) : null}
            </li>
          );
        })}
      </ol>
    </aside>
  );
}
