import { DOCUMENT_DETAIL_LABELS, VERSION_LABELS } from '@/constants';
import type { DocumentItem } from '@/types/document';
import { cn, formatBytes, formatRelative } from '@/utils';
import { getVersionRoleLabel } from '@/utils/documents';

interface VersionHistoryProps {
  document: DocumentItem;
}

// Every version with its role, so it's clear superseded versions never answer questions.
export function VersionHistory({ document }: VersionHistoryProps) {
  return (
    <section className="mt-8">
      <h2 className="text-sm font-semibold">{DOCUMENT_DETAIL_LABELS.versionHistory}</h2>
      <ol className="mt-3 divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
        {document.versions.map((version) => {
          const isActive = version.id === document.activeVersionId;
          return (
            <li key={version.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <span className="font-mono font-medium">
                {VERSION_LABELS.version(version.versionNumber)}
              </span>
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-xs font-medium',
                  isActive ? 'bg-accent-soft text-accent' : 'bg-surface-muted text-muted',
                )}
              >
                {getVersionRoleLabel(version, document.activeVersionId)}
              </span>
              <span className="text-muted">
                {formatBytes(version.sizeBytes)}
                {version.pageCount ? DOCUMENT_DETAIL_LABELS.versionPages(version.pageCount) : ''}
                {version.tableCount ? DOCUMENT_DETAIL_LABELS.versionTables(version.tableCount) : ''}
              </span>
              <span className="ml-auto text-xs text-muted">
                {formatRelative(version.createdAt)}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
