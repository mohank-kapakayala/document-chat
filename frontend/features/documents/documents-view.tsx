"use client";

import { FileText } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { UPLOAD_LIMITS, type DocumentItem } from "@/lib/contracts";
import { DocumentRow } from "./document-row";
import { useDocuments } from "./queries";
import { UploadDropzone } from "./upload-dropzone";
import { useUploadQueue } from "./use-upload-queue";
import { VersionConflictDialog } from "./version-conflict-dialog";

const ACCEPT = Object.values(UPLOAD_LIMITS.accept).flat().join(",");

export function DocumentsView() {
  const { data: docs, isPending, isError, refetch } = useDocuments();
  const queue = useUploadQueue(docs ?? []);
  const versionInput = useRef<HTMLInputElement>(null);
  const [versionTarget, setVersionTarget] = useState<DocumentItem | null>(null);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-8">
      <header className="mb-6">
        <h1 className="text-xl font-semibold">Documents</h1>
        <p className="mt-1 text-sm text-muted">
          Answers only ever come from the active version of each document.
        </p>
      </header>

      <UploadDropzone
        onFiles={(files) => void queue.addFiles(files)}
        items={queue.items}
        onDismiss={queue.dismiss}
      />

      <section aria-labelledby="library-heading" className="mt-8">
        <h2 id="library-heading" className="sr-only">
          Your documents
        </h2>

        {isPending ? (
          <div className="flex justify-center py-12">
            <Spinner label="Loading documents" className="size-5 text-muted" />
          </div>
        ) : isError ? (
          <div className="rounded-xl border border-border bg-surface p-6 text-center text-sm">
            <p>Couldn&apos;t load your documents.</p>
            <Button variant="secondary" size="sm" className="mt-3" onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        ) : docs.length === 0 ? (
          <div className="rounded-xl border border-border bg-surface px-6 py-12 text-center">
            <FileText className="mx-auto size-8 text-muted" aria-hidden />
            <p className="mt-3 font-medium">No documents yet</p>
            <p className="mt-1 text-sm text-muted">
              Upload contracts, policies, manuals or reports to start asking questions.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
            {docs.map((doc) => (
              <DocumentRow
                key={doc.id}
                doc={doc}
                onUploadVersion={(d) => {
                  setVersionTarget(d);
                  versionInput.current?.click();
                }}
              />
            ))}
          </ul>
        )}
      </section>

      {/* Shared picker for "Upload new version"; the target is set right before opening. */}
      <input
        ref={versionInput}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file && versionTarget) void queue.addFiles([file], versionTarget.id);
          setVersionTarget(null);
        }}
      />
      <VersionConflictDialog conflict={queue.conflict} />
    </div>
  );
}
