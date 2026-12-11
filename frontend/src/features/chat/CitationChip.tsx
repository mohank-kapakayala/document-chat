'use client';

import { Tooltip } from '@/components/ui/Tooltip';
import { CITATION_LABELS } from '@/constants';
import type { Citation } from '@/types/chat';
import { cn } from '@/utils';
import { getCitationLabel, isCitationDeleted } from '@/utils/citations';

interface CitationChipProps {
  citation: Citation;
  onSelect: (index: number) => void;
}

// Inline [n] chip in an answer; opens the Sources panel at that source.
export function CitationChip({ citation, onSelect }: CitationChipProps) {
  const isDeleted = isCitationDeleted(citation);
  const label = getCitationLabel(citation);

  const tooltipContent = isDeleted ? (
    CITATION_LABELS.sourceDeleted
  ) : (
    <>
      <span className="font-medium">{label}</span>
      <span className="mt-1 line-clamp-3 block opacity-80">{citation.snippet}</span>
    </>
  );

  return (
    <Tooltip content={tooltipContent}>
      <button
        type="button"
        onClick={() => onSelect(citation.index)}
        aria-label={CITATION_LABELS.chipAriaLabel(
          citation.index,
          isDeleted ? CITATION_LABELS.deleted : label,
        )}
        className={cn(
          'mx-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded px-1 align-text-top font-mono text-[0.7rem] font-medium focus-visible:outline-2 focus-visible:outline-ring',
          isDeleted
            ? 'bg-surface-muted text-muted line-through'
            : 'bg-accent-soft text-accent hover:bg-accent hover:text-accent-foreground',
        )}
      >
        {citation.index}
      </button>
    </Tooltip>
  );
}
