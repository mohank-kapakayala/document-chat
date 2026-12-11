'use client';

import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { AlertDialog, AlertDialogCancel, AlertDialogContent } from '@/components/ui/Dialog';
import { COMMON_LABELS, DELETE_DOCUMENT_LABELS } from '@/constants';
import { useDeleteDocument } from '@/hooks/documents/useDocuments';
import type { DocumentItem } from '@/types/document';

interface DeleteDocumentDialogProps {
  document: DocumentItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}

// States exactly what "delete" removes, because users expect it to be gone.
export function DeleteDocumentDialog({
  document,
  open,
  onOpenChange,
  onDeleted,
}: DeleteDocumentDialogProps) {
  const { mutate: deleteDocument, isPending } = useDeleteDocument();

  function handleDelete() {
    deleteDocument(document.id, {
      onSuccess: () => {
        onOpenChange(false);
        toast.success(DELETE_DOCUMENT_LABELS.deleted(document.name));
        onDeleted?.();
      },
      onError: () => toast.error(DELETE_DOCUMENT_LABELS.deleteFailed),
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent
        title={DELETE_DOCUMENT_LABELS.title(document.name)}
        description={
          <>
            <p>{DELETE_DOCUMENT_LABELS.removes}</p>
            <ul className="list-disc space-y-0.5 pl-5">
              <li>{DELETE_DOCUMENT_LABELS.fileAndVersions(document.versions.length)}</li>
              <li>{DELETE_DOCUMENT_LABELS.indexAndSummary}</li>
              <li>{DELETE_DOCUMENT_LABELS.citationsNote}</li>
            </ul>
            <p className="font-medium text-foreground">{DELETE_DOCUMENT_LABELS.cannotUndo}</p>
          </>
        }
      >
        <AlertDialogCancel asChild>
          <Button variant="secondary" data-testid="delete-document-cancel-btn">
            {COMMON_LABELS.cancel}
          </Button>
        </AlertDialogCancel>
        <Button
          variant="danger"
          loading={isPending}
          data-testid="delete-document-confirm-btn"
          onClick={handleDelete}
        >
          {DELETE_DOCUMENT_LABELS.confirm}
        </Button>
      </AlertDialogContent>
    </AlertDialog>
  );
}
