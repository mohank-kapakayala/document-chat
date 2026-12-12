import { describe, expect, it } from 'vitest';
import type { Citation } from '@/types/chat';
import { getCitationLabel, linkCitationMarkers, splitHighlight } from './citations';

const cite = (index: number): Citation => ({
  index,
  chunkId: `c${index}`,
  documentId: 'd1',
  versionId: 'v1',
  versionNumber: 1,
  documentName: 'Lease.pdf',
  page: index,
  snippet: '…',
  highlight: null,
  status: 'active',
});

describe('linkCitationMarkers', () => {
  it('links markers that have a matching citation', () => {
    expect(linkCitationMarkers('Notice is 60 days [1].', [cite(1)])).toBe(
      'Notice is 60 days [1](#cite-1).',
    );
  });

  it('drops markers the server did not back with a citation', () => {
    expect(linkCitationMarkers('Fact A [1]. Invented B [3].', [cite(1)])).toBe(
      'Fact A [1](#cite-1). Invented B.',
    );
  });

  it('drops every marker when the answer has no citations', () => {
    expect(linkCitationMarkers('Claim [1] and [2].', [])).toBe('Claim and.');
  });

  it('renders pending chips while citations have not arrived', () => {
    expect(linkCitationMarkers('Claim [2]', null)).toBe('Claim [2](#cite-pending-2)');
  });

  it('leaves real markdown links and non-numeric brackets alone', () => {
    const text = 'See [the docs](https://example.com) and [note].';
    expect(linkCitationMarkers(text, [])).toBe(text);
  });
});

describe('getCitationLabel', () => {
  it('names the file, version and page', () => {
    expect(getCitationLabel(cite(3))).toBe('Lease.pdf · v1 · p. 3');
  });

  it('flags a citation whose version has been replaced', () => {
    expect(getCitationLabel({ ...cite(3), status: 'superseded' })).toBe(
      'Lease.pdf · v1 · p. 3 · replaced by a newer version',
    );
  });
});

describe('splitHighlight', () => {
  it('splits the snippet around the supporting text, ignoring case and spacing', () => {
    expect(
      splitHighlight('Intro. The cap is\n12 months of fees. Outro.', 'the cap is 12 months'),
    ).toEqual({
      before: 'Intro. ',
      match: 'The cap is\n12 months',
      after: ' of fees. Outro.',
    });
  });

  it('treats special characters in the quote literally', () => {
    expect(splitHighlight('Fee: $25,000 (USD).', '$25,000 (USD)')?.match).toBe('$25,000 (USD)');
  });

  it('returns null when there is nothing to highlight or no match', () => {
    expect(splitHighlight('Some text.', null)).toBeNull();
    expect(splitHighlight('Some text.', '   ')).toBeNull();
    expect(splitHighlight('Some text.', 'other words')).toBeNull();
  });
});
