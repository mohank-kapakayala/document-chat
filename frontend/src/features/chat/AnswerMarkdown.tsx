'use client';

import { memo } from 'react';
import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { CITATION_LABELS } from '@/constants';
import type { Citation } from '@/types/chat';
import { CITE_PREFIX, linkCitationMarkers, PENDING_PREFIX } from '@/utils/citations';
import { CitationChip } from './CitationChip';

interface AnswerMarkdownProps {
  content: string;
  // null while streaming: markers render as placeholder chips until citations arrive.
  citations: Citation[] | null;
  onCite: (index: number) => void;
}

function getLinkHost(href: string | undefined): string {
  try {
    return href ? new URL(href).host : '';
  } catch {
    // Not an absolute URL.
    return '';
  }
}

// Model output is untrusted: it can echo text planted in someone else's
// document. So raw HTML is skipped, images are never loaded, and external links
// are shown as inert text with the domain visible. Only internal citation links
// become interactive.
export const AnswerMarkdown = memo(function AnswerMarkdown({
  content,
  citations,
  onCite,
}: AnswerMarkdownProps) {
  const components: Components = {
    a: ({ href, children }) => {
      if (href?.startsWith(PENDING_PREFIX)) {
        return (
          <span className="mx-0.5 inline-block rounded bg-surface-muted px-1 font-mono text-[0.7rem] text-muted">
            {children}
          </span>
        );
      }
      if (href?.startsWith(CITE_PREFIX)) {
        const index = Number(href.slice(CITE_PREFIX.length));
        const citation = citations?.find((candidate) => candidate.index === index);
        return citation ? <CitationChip citation={citation} onSelect={onCite} /> : null;
      }
      const host = getLinkHost(href);
      return (
        <span className="underline decoration-dotted" title={CITATION_LABELS.linksNotClickable}>
          {children}
          {host ? <span className="text-muted"> ({host})</span> : null}
        </span>
      );
    },
    img: () => null,
    table: ({ children }) => (
      <div className="my-3 overflow-x-auto">
        <table className="w-full border-collapse text-sm">{children}</table>
      </div>
    ),
    th: ({ children }) => (
      <th className="border border-border bg-surface-muted px-2 py-1 text-left font-medium">
        {children}
      </th>
    ),
    td: ({ children }) => <td className="border border-border px-2 py-1">{children}</td>,
  };

  return (
    <div className="space-y-3 text-[0.9375rem] leading-relaxed [&_li]:ml-5 [&_ol]:list-decimal [&_strong]:font-semibold [&_ul]:list-disc">
      <Markdown skipHtml remarkPlugins={[remarkGfm]} components={components}>
        {linkCitationMarkers(content, citations)}
      </Markdown>
    </div>
  );
});
