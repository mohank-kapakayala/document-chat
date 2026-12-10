import type { Citation } from "@/lib/contracts";

const MARKER = /(\s*)\[(\d{1,2})\](?!\()/g;
export const CITE_PREFIX = "#cite-";
export const PENDING_PREFIX = "#cite-pending-";

/**
 * Turns `[n]` markers in model output into internal links the renderer swaps
 * for citation chips.
 *
 * - citations === null (still streaming): markers become "pending" chips.
 * - otherwise: a marker is kept ONLY if a citation with that index exists.
 *   A marker without one is removed, so the UI never shows a source the
 *   server didn't actually retrieve.
 */
export function linkCitationMarkers(text: string, citations: Citation[] | null): string {
  if (citations === null) {
    return text.replace(MARKER, (_m, ws: string, n: string) => `${ws}[${n}](${PENDING_PREFIX}${n})`);
  }
  const known = new Set(citations.map((c) => c.index));
  // A dropped marker takes its leading whitespace with it: "B [3]." -> "B."
  return text.replace(MARKER, (_m, ws: string, n: string) =>
    known.has(Number(n)) ? `${ws}[${n}](${CITE_PREFIX}${n})` : "",
  );
}
