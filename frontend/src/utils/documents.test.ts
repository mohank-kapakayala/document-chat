import { describe, expect, it } from 'vitest';
import { DOCUMENT_DETAIL_LABELS, INGESTION_STATUS, UPLOAD_LIMITS } from '@/constants';
import type { DocumentItem, DocumentVersion, IngestionStatus } from '@/types/document';
import { getVersionRoleLabel, isProcessing, isReady, validateFile } from './documents';

const version = (id: string, status: IngestionStatus): DocumentVersion => ({
  id,
  versionNumber: 1,
  status,
  progress: 0,
  failureReason: null,
  sizeBytes: 1000,
  pageCount: 1,
  tableCount: 0,
  createdAt: '2026-01-01T00:00:00.000Z',
});

const documentWith = (latest: DocumentVersion, activeVersionId: string | null): DocumentItem => ({
  id: 'd1',
  name: 'Lease.pdf',
  mimeType: 'application/pdf',
  activeVersionId,
  latestVersion: latest,
  versions: [latest],
  summary: null,
  suggestedQuestions: [],
  updatedAt: latest.createdAt,
});

const fileOf = (name: string, size: number) => ({ name, size }) as unknown as File;

describe('isProcessing / isReady', () => {
  it.each([
    [INGESTION_STATUS.QUEUED, true],
    [INGESTION_STATUS.PARSING, true],
    [INGESTION_STATUS.EMBEDDING, true],
    [INGESTION_STATUS.READY, false],
    [INGESTION_STATUS.FAILED, false],
  ])('treats a latest version that is %s as processing=%s', (status, expected) => {
    expect(isProcessing(documentWith(version('v1', status), null))).toBe(expected);
  });

  it('is ready only once a version is active', () => {
    expect(isReady(documentWith(version('v1', INGESTION_STATUS.READY), 'v1'))).toBe(true);
    expect(isReady(documentWith(version('v1', INGESTION_STATUS.PARSING), null))).toBe(false);
  });
});

describe('getVersionRoleLabel', () => {
  it('marks the active version as the one used for answers', () => {
    expect(getVersionRoleLabel(version('v2', INGESTION_STATUS.READY), 'v2')).toBe(
      DOCUMENT_DETAIL_LABELS.versionActive,
    );
  });

  it('marks an older ready version as superseded', () => {
    expect(getVersionRoleLabel(version('v1', INGESTION_STATUS.READY), 'v2')).toBe(
      DOCUMENT_DETAIL_LABELS.versionSuperseded,
    );
  });

  it.each([
    [INGESTION_STATUS.FAILED, DOCUMENT_DETAIL_LABELS.versionFailed],
    [INGESTION_STATUS.EMBEDDING, DOCUMENT_DETAIL_LABELS.versionProcessing],
  ])('labels a non-active %s version', (status, expected) => {
    expect(getVersionRoleLabel(version('v3', status), 'v2')).toBe(expected);
  });
});

describe('validateFile', () => {
  it('accepts a supported, non-empty file within the limit', () => {
    expect(validateFile(fileOf('Report.PDF', 10))).toBeNull();
  });

  it.each([
    ['unsupported type', fileOf('image.png', 10), 'unsupported type'],
    ['empty file', fileOf('empty.txt', 0), 'the file is empty'],
    ['too large', fileOf('big.pdf', UPLOAD_LIMITS.maxBytes + 1), 'is over the'],
  ])('rejects an %s', (_case, file, message) => {
    expect(validateFile(file)).toContain(message);
  });
});
