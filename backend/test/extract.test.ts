import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { extractPages, IngestionError, looksLikeType, mimeTypeForName } from "../src/ingestion/extract.ts";

/** Builds a minimal valid PDF with one text line per page (synthetic content). */
function makePdf(pageTexts: string[]): Buffer {
  const objects: string[] = [];
  const pageIds = pageTexts.map((_, i) => 4 + i * 2);
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageTexts.length} >>`;
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
  pageTexts.forEach((text, i) => {
    const stream = `BT /F1 12 Tf 72 720 Td (${text}) Tj ET`;
    objects[4 + i * 2] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`;
    objects[5 + i * 2] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  });
  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (let id = 1; id < objects.length; id++) {
    offsets[id] = body.length;
    body += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xref = body.length;
  body += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id++) body += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  body += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(body, "latin1");
}

describe("extraction", () => {
  it("extracts PDF text per page with 1-based page numbers", async () => {
    const pages = await extractPages(makePdf(["Lease term is five years", "Rent is due monthly"]), "application/pdf");
    assert.deepEqual(pages, [
      { page: 1, text: "Lease term is five years" },
      { page: 2, text: "Rent is due monthly" },
    ]);
  });

  it("fails a PDF with no text with a message the user can act on", async () => {
    await assert.rejects(extractPages(makePdf([""]), "application/pdf"), IngestionError);
  });

  it("fails a damaged PDF cleanly", async () => {
    await assert.rejects(extractPages(Buffer.from("%PDF-1.4 garbage"), "application/pdf"), IngestionError);
  });

  it("reads plain text without page numbers", async () => {
    const pages = await extractPages(Buffer.from("Hello\n\n  world  "), "text/plain");
    assert.deepEqual(pages, [{ page: null, text: "Hello\nworld" }]);
  });

  it("decides type by extension and checks the bytes match", () => {
    assert.equal(mimeTypeForName("Report.PDF"), "application/pdf");
    assert.equal(mimeTypeForName("notes.md"), "text/markdown");
    assert.equal(mimeTypeForName("virus.exe"), null);
    assert.equal(looksLikeType(Buffer.from("MZ\0\0binary"), "application/pdf"), false);
    assert.equal(looksLikeType(Buffer.from("%PDF-1.7"), "application/pdf"), true);
    assert.equal(looksLikeType(Buffer.from([0x68, 0x00, 0x69]), "text/plain"), false);
    // Invalid UTF-8 (a renamed binary) is rejected even without NUL bytes.
    assert.equal(looksLikeType(Buffer.from([0xff, 0xfe, 0x41, 0xc3]), "text/plain"), false);
    assert.equal(looksLikeType(Buffer.from("Ünïcödé text"), "text/plain"), true);
  });
});
