import Link from 'next/link';
import { DOCUMENT_DETAIL_LABELS, ROUTE_BUILDERS } from '@/constants';
import type { DocumentItem } from '@/types/document';

interface DocumentSummaryProps {
  document: DocumentItem;
  summary: string;
}

// Auto-generated overview plus starter questions, each opening a chat scoped to this document.
export function DocumentSummary({ document, summary }: DocumentSummaryProps) {
  return (
    <section className="mt-8 rounded-xl border border-border bg-surface p-5">
      <h2 className="text-sm font-semibold">{DOCUMENT_DETAIL_LABELS.summaryTitle}</h2>
      <p className="mt-2 text-sm leading-relaxed">{summary}</p>
      <p className="mt-3 text-xs text-muted">{DOCUMENT_DETAIL_LABELS.summaryDisclaimer}</p>

      {document.suggestedQuestions.length > 0 ? (
        <>
          <h3 className="mt-5 text-xs font-medium uppercase tracking-wide text-muted">
            {DOCUMENT_DETAIL_LABELS.suggestedQuestionsTitle}
          </h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {document.suggestedQuestions.map((question) => (
              <li key={question}>
                <Link
                  href={ROUTE_BUILDERS.askDocument(document.id, question)}
                  className="inline-block rounded-full border border-border px-3 py-1 text-sm hover:border-accent hover:bg-accent-soft"
                >
                  {question}
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}
