import {
  ACCEPTED_EXTENSIONS,
  DOCUMENT_DETAIL_LABELS,
  INGESTION_STATUS,
  UPLOAD_LABELS,
  UPLOAD_LIMITS,
} from '@/constants';
import type { DocumentItem, DocumentVersion } from '@/types/document';
import { formatBytes } from '@/utils';

export function isProcessing(document: DocumentItem): boolean {
  const { status } = document.latestVersion;
  return status !== INGESTION_STATUS.READY && status !== INGESTION_STATUS.FAILED;
}

// A document can answer questions once any of its versions is ready.
export function isReady(document: DocumentItem): boolean {
  return Boolean(document.activeVersionId);
}

export function getActiveVersion(document: DocumentItem): DocumentVersion | undefined {
  return document.versions.find((version) => version.id === document.activeVersionId);
}

export function getNextVersionNumber(document: DocumentItem): number {
  return Math.max(...document.versions.map((version) => version.versionNumber)) + 1;
}

// Whether a version is the one answers use, an older one that never will be, or still in flight.
export function getVersionRoleLabel(
  version: DocumentVersion,
  activeVersionId: string | null,
): string {
  if (version.id === activeVersionId) return DOCUMENT_DETAIL_LABELS.versionActive;
  if (version.status === INGESTION_STATUS.READY) return DOCUMENT_DETAIL_LABELS.versionSuperseded;
  if (version.status === INGESTION_STATUS.FAILED) return DOCUMENT_DETAIL_LABELS.versionFailed;
  return DOCUMENT_DETAIL_LABELS.versionProcessing;
}

// UX-only pre-check before an upload starts. The server enforces the real limits.
export function validateFile(file: File): string | null {
  const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
  if (!ACCEPTED_EXTENSIONS.includes(extension)) {
    return UPLOAD_LABELS.unsupportedType(file.name, ACCEPTED_EXTENSIONS.join(', '));
  }
  if (file.size > UPLOAD_LIMITS.maxBytes) {
    return UPLOAD_LABELS.overLimit(
      file.name,
      formatBytes(file.size),
      formatBytes(UPLOAD_LIMITS.maxBytes),
    );
  }
  if (file.size === 0) return UPLOAD_LABELS.emptyFile(file.name);
  return null;
}
