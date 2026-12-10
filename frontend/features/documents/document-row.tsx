"use client";

import { Ellipsis, FileText, FileUp, MessageSquare, RefreshCw, Trash } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import type { DocumentItem } from "@/lib/contracts";
import { formatRelative } from "@/lib/utils";
import { DeleteDocumentDialog } from "./delete-document-dialog";
import { useRetryDocument } from "./queries";
import { StatusBadge } from "./status-badge";

export function VersionLabel({ doc }: { doc: DocumentItem }) {
  const active = doc.versions.find((v) => v.id === doc.activeVersionId);
  const latest = doc.latestVersion;
  if (active && latest.id !== active.id && latest.status !== "failed") {
    return (
      <span className="text-xs text-muted">
        <span className="font-mono">v{latest.versionNumber}</span> processing · answering from{" "}
        <span className="font-mono">v{active.versionNumber}</span>
      </span>
    );
  }
  return <span className="font-mono text-xs text-muted">v{(active ?? latest).versionNumber}</span>;
}

export function DocumentRow({
  doc,
  onUploadVersion,
}: {
  doc: DocumentItem;
  onUploadVersion: (doc: DocumentItem) => void;
}) {
  const router = useRouter();
  const retry = useRetryDocument();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const latest = doc.latestVersion;

  return (
    <li className="flex items-center gap-4 px-4 py-3">
      <FileText className="size-5 shrink-0 text-muted" aria-hidden />
      <div className="min-w-0 flex-1">
        <Link
          href={`/documents/${doc.id}`}
          className="block truncate text-sm font-medium hover:underline"
        >
          {doc.name}
        </Link>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
          <VersionLabel doc={doc} />
          {latest.pageCount && latest.status === "ready" ? (
            <span className="text-xs text-muted">{latest.pageCount} pages</span>
          ) : null}
          <span className="text-xs text-muted">Updated {formatRelative(doc.updatedAt)}</span>
        </div>
        {latest.status === "failed" && latest.failureReason ? (
          <p className="mt-1 text-xs text-danger">{latest.failureReason}</p>
        ) : null}
      </div>

      <StatusBadge version={latest} />

      {latest.status === "failed" ? (
        <Button
          variant="secondary"
          size="sm"
          loading={retry.isPending}
          onClick={() => retry.mutate(doc.id)}
        >
          <RefreshCw /> Retry
        </Button>
      ) : null}

      <Menu>
        <MenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${doc.name}`}>
            <Ellipsis />
          </Button>
        </MenuTrigger>
        <MenuContent>
          <MenuItem
            disabled={!doc.activeVersionId}
            onSelect={() => router.push(`/chat?doc=${doc.id}`)}
          >
            <MessageSquare /> Ask about this document
          </MenuItem>
          <MenuItem onSelect={() => onUploadVersion(doc)}>
            <FileUp /> Upload new version
          </MenuItem>
          <MenuItem destructive onSelect={() => setConfirmDelete(true)}>
            <Trash /> Delete
          </MenuItem>
        </MenuContent>
      </Menu>

      <DeleteDocumentDialog document={doc} open={confirmDelete} onOpenChange={setConfirmDelete} />
    </li>
  );
}
