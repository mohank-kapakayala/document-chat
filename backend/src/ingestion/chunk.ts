import type { ExtractedPage } from "./extract.ts";

export interface Chunk {
  index: number;
  page: number | null;
  content: string;
}

export interface ChunkOptions {
  /** Target chunk length in characters. */
  size: number;
  /** Characters repeated from the end of one chunk at the start of the next. */
  overlap: number;
}

const DEFAULTS: ChunkOptions = { size: 1000, overlap: 150 };

/**
 * Splits each page into overlapping chunks. A chunk never spans two pages, so every
 * chunk has exactly one page number to cite. Cuts prefer a paragraph, sentence or
 * word boundary in the last third of the window.
 */
export function chunkPages(pages: ExtractedPage[], options: ChunkOptions = DEFAULTS): Chunk[] {
  const { size, overlap } = options;
  if (overlap >= size) throw new Error("overlap must be smaller than size");
  const chunks: Chunk[] = [];

  for (const { page, text } of pages) {
    let start = 0;
    while (start < text.length) {
      let end = Math.min(start + size, text.length);
      if (end < text.length) end = findBreak(text, start + Math.floor(size * 0.66), end);
      const content = text.slice(start, end).trim();
      if (content) chunks.push({ index: chunks.length, page, content });
      if (end >= text.length) break;
      // Step forward, keeping the overlap but always making progress.
      start = Math.max(end - overlap, start + 1);
    }
  }
  return chunks;
}

function findBreak(text: string, from: number, to: number): number {
  const window = text.slice(from, to);
  for (const pattern of [/\n(?=[^\n]*$)/, /[.!?]\s(?=[^.!?]*$)/, /\s(?=\S*$)/]) {
    const match = pattern.exec(window);
    if (match) return from + match.index + match[0].length;
  }
  return to;
}
