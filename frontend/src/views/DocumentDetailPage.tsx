'use client';

import { ArrowLeft, MessageSquare, Trash } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { PageLoader } from '@/components/loaders/PageLoader';
import { Button } from '@/components/ui/Button';
import { DOCUMENT_DETAIL_LABELS, ROUTE_BUILDERS, ROUTES } from '@/constants';
import { DeleteDocumentDialog } from '@/features/documents/DeleteDocumentDialog';
import { InstructionsWarning } from '@/features/documents/InstructionsWarning';
import { StatusBadge } from '@/features/documents/StatusBadge';
import { VersionHistory } from '@/features/documents/VersionHistory';
import { VersionLabel } from '@/features/documents/VersionLabel';
import { useDocument } from '@/hooks/documents/useDocuments';
import { isReady } from '@/utils/documents';
import { isNotFoundError } from '@/utils/errors';

interface DocumentDetailPageProps {
  id: string;
}

export function DocumentDetailPage({ id }: DocumentDetailPageProps) {
  const router = useRouter();
  const { data: document, isPending, error } = useDocument(id);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  if (isPending) {
    return <PageLoader label={DOCUMENT_DETAIL_LABELS.loading} className="py-16" />;
  }

  if (error || !document) {
    const isNotFound = isNotFoundError(error);
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="font-medium">
          {isNotFound ? DOCUMENT_DETAIL_LABELS.notFound : DOCUMENT_DETAIL_LABELS.loadFailed}
        </p>
        <p className="mt-1 text-sm text-muted">
          {isNotFound
            ? DOCUMENT_DETAIL_LABELS.notFoundDescription
            : DOCUMENT_DETAIL_LABELS.loadFailedDescription}
        </p>
        <Button asChild variant="secondary" size="sm" className="mt-4">
          <Link href={ROUTES.documents}>{DOCUMENT_DETAIL_LABELS.backToDocuments}</Link>
        </Button>
      </div>
    );
  }

  const canAsk = isReady(document);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8">
      <Link
        href={ROUTES.documents}
        className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> {DOCUMENT_DETAIL_LABELS.backLink}
      </Link>

      <header className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-words text-xl font-semibold">{document.name}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <StatusBadge version={document.latestVersion} />
            <VersionLabel document={document} />
          </div>
        </div>
        <div className="flex gap-2">
          {/* A disabled link isn't a thing, so until it's ready this is a plain disabled button. */}
          <Button asChild={canAsk} disabled={!canAsk} data-testid="document-ask-btn">
            {canAsk ? (
              <Link href={ROUTE_BUILDERS.askDocument(document.id)}>
                <MessageSquare /> {DOCUMENT_DETAIL_LABELS.askAboutThis}
              </Link>
            ) : (
              <>
                <MessageSquare /> {DOCUMENT_DETAIL_LABELS.askAboutThis}
              </>
            )}
          </Button>
          <Button
            variant="secondary"
            data-testid="document-delete-btn"
            onClick={() => setIsDeleteDialogOpen(true)}
            aria-label={DOCUMENT_DETAIL_LABELS.deleteDocument}
          >
            <Trash />
          </Button>
        </div>
      </header>

      {document.latestVersion.containsInstructions ? (
        <InstructionsWarning className="mt-6" />
      ) : null}

      <VersionHistory document={document} />

      <DeleteDocumentDialog
        document={document}
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        onDeleted={() => router.replace(ROUTES.documents)}
      />
    </div>
  );
}
