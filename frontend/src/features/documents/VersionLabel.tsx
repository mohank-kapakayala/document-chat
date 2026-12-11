import { INGESTION_STATUS, VERSION_LABELS } from '@/constants';
import type { DocumentItem } from '@/types/document';
import { getActiveVersion } from '@/utils/documents';

interface VersionLabelProps {
  document: DocumentItem;
}

// Says which version answers come from, and whether a newer one is on its way.
export function VersionLabel({ document }: VersionLabelProps) {
  const activeVersion = getActiveVersion(document);
  const latestVersion = document.latestVersion;
  const isNewerVersionProcessing =
    activeVersion &&
    latestVersion.id !== activeVersion.id &&
    latestVersion.status !== INGESTION_STATUS.FAILED;

  if (isNewerVersionProcessing) {
    return (
      <span className="text-xs text-muted">
        <span className="font-mono">{VERSION_LABELS.version(latestVersion.versionNumber)}</span>
        {VERSION_LABELS.processing}
        <span className="font-mono">{VERSION_LABELS.version(activeVersion.versionNumber)}</span>
      </span>
    );
  }

  return (
    <span className="font-mono text-xs text-muted">
      {VERSION_LABELS.version((activeVersion ?? latestVersion).versionNumber)}
    </span>
  );
}
