import { ASSISTANT_MESSAGE_LABELS, CITATION_LABELS } from '@/constants';
import type { Citation } from '@/types/chat';
import { cn } from '@/utils';
import { getCitationLabel, isCitationDeleted } from '@/utils/citations';

interface MessageSourceListProps {
  citations: Citation[];
  onCite: (index: number) => void;
}

// The row of source buttons under a finished answer.
export function MessageSourceList({ citations, onCite }: MessageSourceListProps) {
  return (
    <div className="mt-3 flex flex-wrap gap-1.5" aria-label={ASSISTANT_MESSAGE_LABELS.sources}>
      {citations.map((citation) => {
        const isDeleted = isCitationDeleted(citation);
        return (
          <button
            key={citation.index}
            type="button"
            onClick={() => onCite(citation.index)}
            className={cn(
              'inline-flex max-w-full items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:border-accent hover:bg-accent-soft',
              isDeleted && 'text-muted',
            )}
          >
            <span className="font-mono font-medium text-accent">{citation.index}</span>
            <span className="truncate">
              {isDeleted ? CITATION_LABELS.sourceDeleted : getCitationLabel(citation)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
