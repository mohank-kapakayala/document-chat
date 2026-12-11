'use client';

import { FileText } from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import { PageLoader } from '@/components/loaders/PageLoader';
import { Button } from '@/components/ui/Button';
import { ACCEPT_ATTRIBUTE, COMMON_LABELS, DOCUMENT_LIST_LABELS } from '@/constants';
import { DocumentRow } from '@/features/documents/DocumentRow';
import { UploadDropzone } from '@/features/documents/UploadDropzone';
import { VersionConflictDialog } from '@/features/documents/VersionConflictDialog';
import { useDocuments } from '@/hooks/documents/useDocuments';
import useUploadQueue from '@/hooks/documents/useUploadQueue';
import type { DocumentItem } from '@/types/document';

export function DocumentsPage() {
  const { data: documents, isPending, isError, refetch } = useDocuments();
  const uploadQueue = useUploadQueue(documents ?? []);
  const versionInputRef = useRef<HTMLInputElement>(null);
  const [versionTarget, setVersionTarget] = useState<DocumentItem | null>(null);

  // One shared file picker serves every row's "Upload new version".
  function handleUploadVersion(document: DocumentItem) {
    setVersionTarget(document);
    versionInputRef.current?.click();
  }

  function handleVersionFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file && versionTarget) void uploadQueue.addFiles([file], versionTarget.id);
    setVersionTarget(null);
  }

  const renderContent = () => {
    if (isPending) {
      return <PageLoader label={DOCUMENT_LIST_LABELS.loading} className="py-12" />;
    }

    if (isError) {
      return (
        <div className="rounded-xl border border-border bg-surface p-6 text-center text-sm">
          <p>{DOCUMENT_LIST_LABELS.loadFailed}</p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-3"
            data-testid="documents-try-again-btn"
            onClick={() => refetch()}
          >
            {COMMON_LABELS.tryAgain}
          </Button>
        </div>
      );
    }

    if (documents.length === 0) {
      return (
        <div className="rounded-xl border border-border bg-surface px-6 py-12 text-center">
          <FileText className="mx-auto size-8 text-muted" aria-hidden />
          <p className="mt-3 font-medium">{DOCUMENT_LIST_LABELS.emptyTitle}</p>
          <p className="mt-1 text-sm text-muted">{DOCUMENT_LIST_LABELS.emptyDescription}</p>
        </div>
      );
    }

    return (
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
        {documents.map((document) => (
          <DocumentRow
            key={document.id}
            document={document}
            onUploadVersion={handleUploadVersion}
          />
        ))}
      </ul>
    );
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-8">
      <header className="mb-6">
        <h1 className="text-xl font-semibold">{DOCUMENT_LIST_LABELS.title}</h1>
        <p className="mt-1 text-sm text-muted">{DOCUMENT_LIST_LABELS.description}</p>
      </header>

      <UploadDropzone
        onFiles={(files) => void uploadQueue.addFiles(files)}
        items={uploadQueue.items}
        onDismiss={uploadQueue.dismiss}
      />

      <section aria-labelledby="library-heading" className="mt-8">
        <h2 id="library-heading" className="sr-only">
          {DOCUMENT_LIST_LABELS.libraryHeading}
        </h2>
        {renderContent()}
      </section>

      <input
        ref={versionInputRef}
        type="file"
        accept={ACCEPT_ATTRIBUTE}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={handleVersionFileChange}
      />
      <VersionConflictDialog conflict={uploadQueue.conflict} />
    </div>
  );
}
