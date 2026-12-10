"use client";

import { memo } from "react";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Citation } from "@/lib/contracts";
import { CitationChip } from "./citation-chip";
import { CITE_PREFIX, linkCitationMarkers, PENDING_PREFIX } from "./citations";

/**
 * Model output is untrusted: it can echo text planted in someone else's
 * document. So raw HTML is skipped, images are never loaded, and external
 * links are shown as inert text with the domain visible. Only internal
 * citation links become interactive.
 */
export const AnswerMarkdown = memo(function AnswerMarkdown({
  content,
  citations,
  onCite,
}: {
  content: string;
  citations: Citation[] | null;
  onCite: (index: number) => void;
}) {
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
        const citation = citations?.find((c) => c.index === index);
        return citation ? <CitationChip citation={citation} onSelect={onCite} /> : null;
      }
      let host = "";
      try {
        host = href ? new URL(href).host : "";
      } catch {
        // not an absolute URL
      }
      return (
        <span className="underline decoration-dotted" title="Links in answers are not clickable">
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
