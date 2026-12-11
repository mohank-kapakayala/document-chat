import { extractText } from "unpdf";

export interface ExtractedPage {
  /** 1-based page number; null for formats without pages (plain text, Markdown). */
  page: number | null;
  text: string;
}

/** A failure whose message is safe and useful to show the user (stored as failure_reason). */
export class IngestionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IngestionError";
  }
}

export const SUPPORTED_TYPES = {
  "application/pdf": [".pdf"],
  "text/plain": [".txt"],
  "text/markdown": [".md"],
} as const satisfies Record<string, readonly string[]>;

export type SupportedMimeType = keyof typeof SUPPORTED_TYPES;

/** Maps a file name to its supported MIME type, or null. The extension decides, not the browser. */
export function mimeTypeForName(fileName: string): SupportedMimeType | null {
  const extension = fileName.slice(fileName.lastIndexOf(".")).toLowerCase();
  for (const [mimeType, extensions] of Object.entries(SUPPORTED_TYPES)) {
    if ((extensions as readonly string[]).includes(extension)) return mimeType as SupportedMimeType;
  }
  return null;
}

/** Checks the bytes match the claimed type, so a renamed binary is rejected before parsing. */
export function looksLikeType(bytes: Buffer, mimeType: SupportedMimeType): boolean {
  if (mimeType === "application/pdf") return bytes.subarray(0, 5).toString("latin1") === "%PDF-";
  // Text files: must be valid UTF-8 without NUL bytes.
  if (bytes.includes(0)) return false;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes).length > 0;
  } catch {
    return false;
  }
}

function normalise(text: string): string {
  return text
    .replace(/\u0000/g, "")
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();
}

export async function extractPages(bytes: Buffer, mimeType: SupportedMimeType): Promise<ExtractedPage[]> {
  let pages: ExtractedPage[];
  if (mimeType === "application/pdf") {
    let text: string[];
    try {
      ({ text } = await extractText(new Uint8Array(bytes), { mergePages: false }));
    } catch {
      throw new IngestionError("This PDF couldn't be read. It may be damaged or password-protected.");
    }
    pages = text.map((pageText, index) => ({ page: index + 1, text: normalise(pageText) }));
  } else {
    pages = [{ page: null, text: normalise(new TextDecoder("utf-8").decode(bytes)) }];
  }

  const withText = pages.filter((page) => page.text.length > 0);
  if (withText.length === 0) {
    throw new IngestionError(
      "No extractable text found. This looks like a scanned document; OCR isn't supported yet.",
    );
  }
  return withText;
}
