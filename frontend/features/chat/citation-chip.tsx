"use client";

import { Tooltip } from "@/components/ui/menu";
import type { Citation } from "@/lib/contracts";
import { cn } from "@/lib/utils";

export function citationLabel(c: Citation) {
  return `${c.documentName} · v${c.versionNumber}${c.page ? ` · p. ${c.page}` : ""}`;
}

export function CitationChip({
  citation,
  onSelect,
}: {
  citation: Citation;
  onSelect: (index: number) => void;
}) {
  const deleted = citation.status === "deleted";
  return (
    <Tooltip
      content={
        deleted ? (
          "Source deleted"
        ) : (
          <>
            <span className="font-medium">{citationLabel(citation)}</span>
            <span className="mt-1 line-clamp-3 block opacity-80">{citation.snippet}</span>
          </>
        )
      }
    >
      <button
        type="button"
        onClick={() => onSelect(citation.index)}
        aria-label={`Source ${citation.index}: ${deleted ? "deleted" : citationLabel(citation)}`}
        className={cn(
          "mx-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded px-1 align-text-top font-mono text-[0.7rem] font-medium focus-visible:outline-2 focus-visible:outline-ring",
          deleted
            ? "bg-surface-muted text-muted line-through"
            : "bg-accent-soft text-accent hover:bg-accent hover:text-accent-foreground",
        )}
      >
        {citation.index}
      </button>
    </Tooltip>
  );
}
