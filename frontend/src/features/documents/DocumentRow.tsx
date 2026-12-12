'use client';

import { Ellipsis, FileText, FileUp, MessageSquare, RefreshCw, Trash } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/Menu';
import { COMMON_LABELS, DOCUMENT_LIST_LABELS, INGESTION_STATUS, ROUTE_BUILDERS } from '@/constants';
import { useRetryDocument } from '@/hooks/documents/useDocuments';
import type { DocumentItem } from '@/types/document';
import { formatRelative } from '@/utils';
import { isReady } from '@/utils/documents';
import { DeleteDocumentDialog } from './DeleteDocumentDialog';
import { InstructionsWarning } from './InstructionsWarning';
import { StatusBadge } from './StatusBadge';
import { VersionLabel } from './VersionLabel';

interface DocumentRowProps {
  document: DocumentItem;
  onUploadVersion: (document: DocumentItem) => void;
}

export function DocumentRow({ document, onUploadVersion }: DocumentRowProps) {
  const router = useRouter();
  const { mutate: retryDocument, isPending: isRetrying } = useRetryDocument();
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const latestVersion = document.latestVersion;
  const isFailed = latestVersion.status === INGESTION_STATUS.FAILED;
  // Page count is only known once the version has been read.
  const readyPageCount =
    latestVersion.status === INGESTION_STATUS.READY ? latestVersion.pageCount : null;

  return (
    <li className="flex items-center gap-4 px-4 py-3">
      <FileText className="size-5 shrink-0 text-muted" aria-hidden />
      <div className="min-w-0 flex-1">
        <Link
          href={ROUTE_BUILDERS.document(document.id)}
          className="block truncate text-sm font-medium hover:underline"
        >
          {document.name}
        </Link>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
          <VersionLabel document={document} />
          {readyPageCount ? (
            <span className="text-xs text-muted">
              {DOCUMENT_LIST_LABELS.pageCount(readyPageCount)}
            </span>
          ) : null}
          <span className="text-xs text-muted">
            {DOCUMENT_LIST_LABELS.updated(formatRelative(document.updatedAt))}
          </span>
        </div>
        {latestVersion.containsInstructions ? (
          <InstructionsWarning compact className="mt-1" />
        ) : null}
        {isFailed && latestVersion.failureReason ? (
          <p className="mt-1 text-xs text-danger">{latestVersion.failureReason}</p>
        ) : null}
      </div>

      <StatusBadge version={latestVersion} />

      {isFailed && latestVersion.canRetry ? (
        <Button
          variant="secondary"
          size="sm"
          loading={isRetrying}
          data-testid="document-retry-btn"
          onClick={() => retryDocument(document.id)}
        >
          <RefreshCw /> {COMMON_LABELS.retry}
        </Button>
      ) : null}

      <Menu>
        <MenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            data-testid="document-actions-btn"
            aria-label={DOCUMENT_LIST_LABELS.documentActions(document.name)}
          >
            <Ellipsis />
          </Button>
        </MenuTrigger>
        <MenuContent>
          <MenuItem
            disabled={!isReady(document)}
            onSelect={() => router.push(ROUTE_BUILDERS.askDocument(document.id))}
          >
            <MessageSquare /> {DOCUMENT_LIST_LABELS.askAboutDocument}
          </MenuItem>
          <MenuItem onSelect={() => onUploadVersion(document)}>
            <FileUp /> {DOCUMENT_LIST_LABELS.uploadNewVersion}
          </MenuItem>
          <MenuItem destructive onSelect={() => setIsDeleteDialogOpen(true)}>
            <Trash /> {DOCUMENT_LIST_LABELS.delete}
          </MenuItem>
        </MenuContent>
      </Menu>

      <DeleteDocumentDialog
        document={document}
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
      />
    </li>
  );
}
