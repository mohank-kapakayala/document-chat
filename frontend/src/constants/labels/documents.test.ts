import { describe, expect, it } from 'vitest';
import { DOCUMENT_DETAIL_LABELS, DOCUMENT_LIST_LABELS } from './documents';

describe('page count labels', () => {
  it('uses the singular for exactly one page', () => {
    expect(DOCUMENT_LIST_LABELS.pageCount(1)).toBe('1 page');
    expect(DOCUMENT_DETAIL_LABELS.versionPages(1)).toBe(' · 1 page');
  });

  it('uses the plural otherwise', () => {
    expect(DOCUMENT_LIST_LABELS.pageCount(0)).toBe('0 pages');
    expect(DOCUMENT_LIST_LABELS.pageCount(12)).toBe('12 pages');
    expect(DOCUMENT_DETAIL_LABELS.versionPages(3)).toBe(' · 3 pages');
  });
});
