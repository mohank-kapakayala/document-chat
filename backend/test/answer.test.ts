import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createAnswerAssembler, NO_ANSWER_TEXT, type AnswerPart } from "../src/chat/answer.ts";
import type { RetrievedChunk } from "../src/chat/retrieve.ts";

// Synthetic chunks only.
const chunk = (n: number): RetrievedChunk => ({
  chunkId: `chunk-${n}`,
  documentId: `doc-${n}`,
  versionId: `ver-${n}`,
  versionNumber: 1,
  documentName: `Doc ${n}.pdf`,
  page: n + 1,
  content: `Passage ${n}`,
  similarity: 0.8,
});

const textOf = (parts: AnswerPart[]) =>
  parts.map((part) => (part.type === "text" ? part.text : "")).join("");

describe("createAnswerAssembler", () => {
  it("numbers cited chunks in order of first use and adds markers after cited text", () => {
    const a = createAnswerAssembler([chunk(0), chunk(1), chunk(2)]);
    const parts: AnswerPart[] = [];
    a.blockStart();
    parts.push(...a.text("The lease runs five years."));
    a.citation(2);
    parts.push(...a.blockStop());
    a.blockStart();
    parts.push(...a.text(" Rent is due monthly."));
    a.citation(0);
    a.citation(2);
    parts.push(...a.blockStop());
    const done = a.finish();

    assert.equal(textOf(parts), "The lease runs five years. [1] Rent is due monthly. [2][1]");
    assert.equal(done.type, "done");
    if (done.type !== "done") return;
    assert.equal(done.noAnswer, false);
    assert.deepEqual(
      done.citations.map((c) => [c.index, c.chunkId, c.page]),
      [
        [1, "chunk-2", 3],
        [2, "chunk-0", 1],
      ],
    );
  });

  it("hides the INSUFFICIENT sentinel even when it arrives in pieces", () => {
    const a = createAnswerAssembler([chunk(0)]);
    a.blockStart();
    const shown = [...a.text("INSUFF"), ...a.text("ICIENT_INFOR"), ...a.text("MATION")];
    a.blockStop();
    assert.equal(textOf(shown), "");
    assert.deepEqual(a.finish(), { type: "done", noAnswer: true, content: NO_ANSWER_TEXT, citations: [] });
  });

  it("treats an answer without any citation as unsupported", () => {
    const a = createAnswerAssembler([chunk(0)]);
    a.blockStart();
    a.text("Paris is the capital of France, as everyone knows.");
    a.blockStop();
    const done = a.finish();
    assert.equal(done.type === "done" && done.noAnswer, true);
  });

  it("ignores a citation index that doesn't match a retrieved chunk", () => {
    const a = createAnswerAssembler([chunk(0)]);
    a.blockStart();
    const parts = [...a.text("Supported claim.")];
    a.citation(0);
    a.citation(7);
    parts.push(...a.blockStop());
    assert.equal(textOf(parts), "Supported claim. [1]");
    const done = a.finish();
    assert.equal(done.type === "done" && done.citations.length, 1);
  });

  it("streams short non-sentinel text as soon as it can't be the sentinel", () => {
    const a = createAnswerAssembler([chunk(0)]);
    a.blockStart();
    assert.equal(textOf(a.text("IN")), "");
    assert.equal(textOf(a.text(" 2024,")), "IN 2024,");
  });
});
