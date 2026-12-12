'use client';

import { ArrowRight, FileX, Quote, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/Button';
import { CITATION_LABELS, ROUTE_BUILDERS, SOURCES_PANEL_LABELS } from '@/constants';
import type { Citation } from '@/types/chat';
import { cn } from '@/utils';
import { isCitationDeleted, isCitationSuperseded, splitHighlight } from '@/utils/citations';

interface SourcesPanelProps {
  citations: Citation[];
  // The source to scroll to and focus.
  activeIndex: number | null;
  onClose: () => void;
}

// Shows the exact passages behind an answer. On large screens it's a side panel;
// below lg it's a bottom sheet.
export function SourcesPanel({ citations, activeIndex, onClose }: SourcesPanelProps) {
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    if (activeIndex == null) return;
    const item = listRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
    item?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    item?.focus({ preventScroll: true });
  }, [activeIndex, citations]);

  return (
    <aside
      aria-label={SOURCES_PANEL_LABELS.title}
      className="fixed inset-x-0 bottom-0 z-40 flex max-h-[60vh] flex-col rounded-t-2xl border-t border-border bg-surface shadow-2xl lg:static lg:z-auto lg:max-h-none lg:w-96 lg:shrink-0 lg:rounded-none lg:border-l lg:border-t-0 lg:shadow-none"
    >
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold">{SOURCES_PANEL_LABELS.title}</h2>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onClose}
          data-testid="sources-close-btn"
          aria-label={SOURCES_PANEL_LABELS.close}
        >
          <X />
        </Button>
      </div>
      <ol ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-4">
        {citations.map((citation) => {
          const isDeleted = isCitationDeleted(citation);
          return (
            <li
              key={citation.index}
              data-index={citation.index}
              tabIndex={-1}
              className={cn(
                'rounded-xl border border-border p-3 outline-none transition-colors',
                citation.index === activeIndex && 'border-accent ring-2 ring-accent/20',
              )}
            >
              <div className="flex items-start gap-2">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded bg-accent-soft font-mono text-[0.7rem] font-medium text-accent">
                  {citation.index}
                </span>
                <div className="min-w-0 flex-1">
                  {isDeleted ? (
                    <p className="flex items-center gap-1.5 text-sm text-muted">
                      <FileX className="size-4" aria-hidden /> {CITATION_LABELS.sourceDeleted}
                    </p>
                  ) : (
                    <>
                      <p className="truncate text-sm font-medium">{citation.documentName}</p>
                      <p className="font-mono text-xs text-muted">
                        {SOURCES_PANEL_LABELS.version(citation.versionNumber, citation.page)}
                      </p>
                      {isCitationSuperseded(citation) ? (
                        <p className="mt-0.5 text-xs text-warning">
                          {SOURCES_PANEL_LABELS.superseded}
                        </p>
                      ) : null}
                    </>
                  )}
                </div>
              </div>
              {isDeleted ? null : (
                <>
                  <blockquote className="mt-3 flex gap-2 border-l-2 border-accent/40 pl-3 text-sm leading-relaxed">
                    <Quote className="mt-0.5 size-3.5 shrink-0 text-muted" aria-hidden />
                    <HighlightedSnippet citation={citation} />
                  </blockquote>
                  <Link
                    href={ROUTE_BUILDERS.document(citation.documentId)}
                    className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                  >
                    {/* Same-tab, in-app link: an arrow, not the new-tab icon. */}
                    {SOURCES_PANEL_LABELS.openDocument}{' '}
                    <ArrowRight className="size-3" aria-hidden />
                  </Link>
                </>
              )}
            </li>
          );
        })}
      </ol>
    </aside>
  );
}

// The passage, with the exact supporting text marked when the server provided it.
function HighlightedSnippet({ citation }: { citation: Citation }) {
  const parts = splitHighlight(citation.snippet, citation.highlight);
  if (!parts) return <span className="whitespace-pre-wrap">{citation.snippet}</span>;
  return (
    <span className="whitespace-pre-wrap">
      {parts.before}
      <mark className="rounded bg-accent-soft px-0.5 text-foreground">{parts.match}</mark>
      {parts.after}
    </span>
  );
}
