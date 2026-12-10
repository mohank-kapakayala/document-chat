"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
} from "@/components/ui/dialog";
import type { DocumentItem } from "@/lib/contracts";
import { useDeleteDocument } from "./queries";

/** States exactly what "delete" removes, because users expect it to be gone. */
export function DeleteDocumentDialog({
  document,
  open,
  onOpenChange,
  onDeleted,
}: {
  document: DocumentItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}) {
  const del = useDeleteDocument();
  const versions = document.versions.length;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent
        title={`Delete “${document.name}”?`}
        description={
          <>
            <p>This permanently removes:</p>
            <ul className="list-disc space-y-0.5 pl-5">
              <li>
                the file and {versions === 1 ? "its only version" : `all ${versions} versions`}
              </li>
              <li>its search index and summary</li>
              <li>the quoted passages in past chats (they&apos;ll show “Source deleted”)</li>
            </ul>
            <p className="font-medium text-foreground">This can&apos;t be undone.</p>
          </>
        }
      >
        <AlertDialogCancel asChild>
          <Button variant="secondary">Cancel</Button>
        </AlertDialogCancel>
        <Button
          variant="danger"
          loading={del.isPending}
          onClick={() =>
            del.mutate(document.id, {
              onSuccess: () => {
                onOpenChange(false);
                toast.success(`Deleted ${document.name}`);
                onDeleted?.();
              },
              onError: () => toast.error("Couldn't delete the document. Please try again."),
            })
          }
        >
          Delete permanently
        </Button>
      </AlertDialogContent>
    </AlertDialog>
  );
}
