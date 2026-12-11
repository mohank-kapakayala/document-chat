import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { chunkPages } from "../src/ingestion/chunk.ts";

describe("chunkPages", () => {
  it("never lets a chunk span two pages, and keeps page numbers", () => {
    const pages = [
      { page: 1, text: "Alpha. ".repeat(300) },
      { page: 2, text: "Beta. ".repeat(10) },
    ];
    const chunks = chunkPages(pages, { size: 500, overlap: 50 });
    assert.ok(chunks.filter((chunk) => chunk.page === 1).every((chunk) => !chunk.content.includes("Beta")));
    assert.deepEqual(
      chunks.filter((chunk) => chunk.page === 2).map((chunk) => chunk.content),
      ["Beta. ".repeat(10).trim()],
    );
  });

  it("respects the size limit, overlaps neighbours, and numbers chunks in order", () => {
    const text = Array.from({ length: 200 }, (_, i) => `Sentence number ${i}.`).join(" ");
    const chunks = chunkPages([{ page: 1, text }], { size: 300, overlap: 60 });
    assert.ok(chunks.length > 5);
    chunks.forEach((chunk, i) => {
      assert.equal(chunk.index, i);
      assert.ok(chunk.content.length <= 300);
    });
    // Each chunk starts inside the previous one (overlap), so no text falls between chunks.
    for (let i = 1; i < chunks.length; i++) {
      assert.ok(chunks[i - 1]!.content.includes(chunks[i]!.content.slice(0, 15)));
    }
    assert.ok(chunks.at(-1)!.content.endsWith("Sentence number 199."));
  });

  it("prefers sentence boundaries over cutting words", () => {
    const text = "First sentence is here. Second sentence follows it. Third one ends the page.";
    const [first] = chunkPages([{ page: null, text }], { size: 60, overlap: 10 });
    assert.equal(first!.content, "First sentence is here. Second sentence follows it.");
  });

  it("rejects an overlap that would never make progress", () => {
    assert.throws(() => chunkPages([{ page: 1, text: "x" }], { size: 10, overlap: 10 }));
  });
});
