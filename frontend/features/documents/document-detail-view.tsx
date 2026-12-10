"use client";

import { ArrowLeft, MessageSquare, Trash } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ApiError } from "@/lib/errors";
import { cn, formatBytes, formatRelative } from "@/lib/utils";
import { DeleteDocumentDialog } from "./delete-document-dialog";
import { VersionLabel } from "./document-row";
import { useDocument } from "./queries";
import { StatusBadge } from "./status-badge";

export function DocumentDetailView({ id }: { id: string }) {
  const router = useRouter();
  const { data: doc, isPending, error } = useDocument(id);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (isPending) {
    return (
      <div className="flex justify-center py-16">
        <Spinner label="Loading document" className="size-5 text-muted" />
      </div>
    );
  }
  if (error || !doc) {
    const notFound = error instanceof ApiError && error.status === 404;
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="font-medium">{notFound ? "Document not found" : "Couldn't load document"}</p>
        <p className="mt-1 text-sm text-muted">
          {notFound ? "It may have been deleted." : "Please try again."}
        </p>
        <Button asChild variant="secondary" size="sm" className="mt-4">
          <Link href="/documents">Back to documents</Link>
        </Button>
      </div>
    );
  }

  const askHref = (q?: string) =>
    `/chat?doc=${doc.id}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8">
      <Link
        href="/documents"
        className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Documents
      </Link>

      <header className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-words text-xl font-semibold">{doc.name}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <StatusBadge version={doc.latestVersion} />
            <VersionLabel doc={doc} />
          </div>
        </div>
        <div className="flex gap-2">
          <Button asChild={!!doc.activeVersionId} disabled={!doc.activeVersionId}>
            {doc.activeVersionId ? (
              <Link href={askHref()}>
                <MessageSquare /> Ask about this
              </Link>
            ) : (
              <>
                <MessageSquare /> Ask about this
              </>
            )}
          </Button>
          <Button variant="secondary" onClick={() => setConfirmDelete(true)} aria-label="Delete document">
            <Trash />
          </Button>
        </div>
      </header>

      {doc.summary ? (
        <section className="mt-8 rounded-xl border border-border bg-surface p-5">
          <h2 className="text-sm font-semibold">What&apos;s in this document</h2>
          <p className="mt-2 text-sm leading-relaxed">{doc.summary}</p>
          <p className="mt-3 text-xs text-muted">
            Auto-generated overview. Check important details against the cited source.
          </p>

          {doc.suggestedQuestions.length > 0 ? (
            <>
              <h3 className="mt-5 text-xs font-medium uppercase tracking-wide text-muted">
                Questions to start with
              </h3>
              <ul className="mt-2 flex flex-wrap gap-2">
                {doc.suggestedQuestions.map((q) => (
                  <li key={q}>
                    <Link
                      href={askHref(q)}
                      className="inline-block rounded-full border border-border px-3 py-1 text-sm hover:border-accent hover:bg-accent-soft"
                    >
                      {q}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </section>
      ) : null}

      <section className="mt-8">
        <h2 className="text-sm font-semibold">Version history</h2>
        <ol className="mt-3 divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
          {doc.versions.map((v) => {
            const isActive = v.id === doc.activeVersionId;
            return (
              <li key={v.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                <span className="font-mono font-medium">v{v.versionNumber}</span>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-xs font-medium",
                    isActive ? "bg-accent-soft text-accent" : "bg-surface-muted text-muted",
                  )}
                >
                  {isActive
                    ? "Active: used for answers"
                    : v.status === "ready"
                      ? "Superseded: never used"
                      : v.status === "failed"
                        ? "Failed"
                        : "Processing"}
                </span>
                <span className="text-muted">
                  {formatBytes(v.sizeBytes)}
                  {v.pageCount ? ` · ${v.pageCount} pages` : ""}
                  {v.tableCount ? ` · ${v.tableCount} tables` : ""}
                </span>
                <span className="ml-auto text-xs text-muted">{formatRelative(v.createdAt)}</span>
              </li>
            );
          })}
        </ol>
      </section>

      <DeleteDocumentDialog
        document={doc}
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        onDeleted={() => router.replace("/documents")}
      />
    </div>
  );
}
