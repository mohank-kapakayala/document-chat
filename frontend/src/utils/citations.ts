import { CITATION_LABELS, CITATION_STATUS } from '@/constants';
import type { Citation } from '@/types/chat';

const MARKER = /(\s*)\[(\d{1,2})\](?!\()/g;
export const CITE_PREFIX = '#cite-';
export const PENDING_PREFIX = '#cite-pending-';

// Turns `[n]` markers in model output into internal links the renderer swaps
// for citation chips.
// - citations === null (still streaming): markers become "pending" chips.
// - otherwise: a marker is kept ONLY if a citation with that index exists. A
//   marker without one is removed, so the UI never shows a source the server
//   didn't actually retrieve.
export function linkCitationMarkers(text: string, citations: Citation[] | null): string {
  if (citations === null) {
    return text.replace(
      MARKER,
      (_match, whitespace: string, index: string) =>
        `${whitespace}[${index}](${PENDING_PREFIX}${index})`,
    );
  }
  const knownIndexes = new Set(citations.map((citation) => citation.index));
  // A dropped marker takes its leading whitespace with it: "B [3]." -> "B."
  return text.replace(MARKER, (_match, whitespace: string, index: string) =>
    knownIndexes.has(Number(index)) ? `${whitespace}[${index}](${CITE_PREFIX}${index})` : '',
  );
}

export function isCitationDeleted(citation: Citation): boolean {
  return citation.status === CITATION_STATUS.DELETED;
}

export function isCitationSuperseded(citation: Citation): boolean {
  return citation.status === CITATION_STATUS.SUPERSEDED;
}

// "file.pdf · v1 · p. 3", flagged when that version has since been replaced.
export function getCitationLabel(citation: Citation): string {
  const label = CITATION_LABELS.label(citation.documentName, citation.versionNumber, citation.page);
  return isCitationSuperseded(citation) ? `${label}${CITATION_LABELS.supersededSuffix}` : label;
}

export interface HighlightParts {
  before: string;
  match: string;
  after: string;
}

// Finds the supporting text inside a snippet, ignoring case and whitespace differences.
// Returns null when there is nothing to highlight or it isn't in the snippet.
export function splitHighlight(snippet: string, highlight: string | null): HighlightParts | null {
  const words = highlight?.trim().split(/\s+/).filter(Boolean) ?? [];
  if (words.length === 0) return null;
  const escaped = words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const match = new RegExp(escaped.join('\\s+'), 'i').exec(snippet);
  if (!match) return null;
  return {
    before: snippet.slice(0, match.index),
    match: match[0],
    after: snippet.slice(match.index + match[0].length),
  };
}
