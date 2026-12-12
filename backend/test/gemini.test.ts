import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NO_ANSWER_TEXT } from "../src/chat/answer.ts";
import { assembleStructuredAnswer, normaliseForMatch } from "../src/chat/gemini.ts";
import type { RetrievedChunk } from "../src/chat/retrieve.ts";

const chunk = (id: string, content: string, page: number | null = 1): RetrievedChunk => ({
  chunkId: id,
  documentId: `doc-${id}`,
  versionId: `ver-${id}`,
  versionNumber: 1,
  documentName: `${id}.pdf`,
  page,
  content,
  similarity: 0.8,
});

const chunks = [
  chunk("a", "The office lease runs for five years starting in January 2027."),
  chunk("b", "Monthly rent is 4,000 dollars, payable on the first day of each month.", 2),
];

describe("assembleStructuredAnswer (Gemini grounding)", () => {
  it("keeps segments whose quote is in a cited source, numbering citations by first use", () => {
    const done = assembleStructuredAnswer(chunks, {
      insufficient: false,
      segments: [
        { text: "Rent is $4,000 a month.", sources: [2], quote: "Monthly rent is 4,000 dollars" },
        { text: "The lease lasts five years.", sources: [1], quote: "lease runs for five years" },
        { text: "Rent is due on the 1st.", sources: [2], quote: "payable on the first day" },
      ],
    });
    assert.equal(done.noAnswer, false);
    assert.equal(done.content, "Rent is $4,000 a month. [1] The lease lasts five years. [2] Rent is due on the 1st. [1]");
    assert.deepEqual(
      done.citations.map((c) => [c.index, c.chunkId, c.page]),
      [
        [1, "b", 2],
        [2, "a", 1],
      ],
    );
  });

  it("drops a segment whose quote isn't in the source it cites", () => {
    const done = assembleStructuredAnswer(chunks, {
      insufficient: false,
      segments: [
        { text: "The lease lasts five years.", sources: [1], quote: "lease runs for five years" },
        { text: "There is a break clause after two years.", sources: [1], quote: "break clause after two years" },
        // Real quote, wrong source: still not shown, and source 1 is not credited for it.
        { text: "Rent is $4,000.", sources: [1], quote: "Monthly rent is 4,000 dollars" },
      ],
    });
    assert.equal(done.content, "The lease lasts five years. [1]");
    assert.equal(done.citations.length, 1);
  });

  it("ignores source numbers outside the retrieved chunks", () => {
    const done = assembleStructuredAnswer(chunks, {
      insufficient: false,
      segments: [{ text: "Five years.", sources: [0, 3, 99], quote: "lease runs for five years" }],
    });
    assert.equal(done.noAnswer, true);
    assert.equal(done.content, NO_ANSWER_TEXT);
    assert.deepEqual(done.citations, []);
  });

  it("returns no answer when the model says the sources are insufficient", () => {
    const done = assembleStructuredAnswer(chunks, {
      insufficient: true,
      segments: [{ text: "Guess.", sources: [1], quote: "lease runs for five years" }],
    });
    assert.equal(done.noAnswer, true);
  });

  it("rejects quotes too short to prove anything", () => {
    const done = assembleStructuredAnswer(chunks, {
      insufficient: false,
      segments: [{ text: "Five years.", sources: [1], quote: "five" }],
    });
    assert.equal(done.noAnswer, true);
  });

  it("matches quotes across case, whitespace and curly-quote differences", () => {
    assert.equal(normaliseForMatch("The  Office\nLEASE “runs”"), 'the office lease "runs"');
    const done = assembleStructuredAnswer(
      [chunk("c", "Notice must be given in\nwriting — 30 days before.")],
      { insufficient: false, segments: [{ text: "Give 30 days' written notice.", sources: [1], quote: "given in writing - 30 days" }] },
    );
    assert.equal(done.noAnswer, false);
  });

  it("keeps list formatting from segment text", () => {
    const done = assembleStructuredAnswer(chunks, {
      insufficient: false,
      segments: [
        { text: "Key terms:", sources: [1], quote: "office lease runs" },
        { text: "\n- Five years", sources: [1], quote: "for five years" },
        { text: "\n- $4,000 per month", sources: [2], quote: "rent is 4,000 dollars" },
      ],
    });
    assert.equal(done.content, "Key terms: [1]\n- Five years [1]\n- $4,000 per month [2]");
  });

  it("highlights the verified quote, keeping it inside the snippet of a long chunk", () => {
    const long = chunk("d", `${"Background text. ".repeat(80)}The liability cap is 12 months of fees. ${"More text. ".repeat(80)}`);
    const done = assembleStructuredAnswer([long], {
      insufficient: false,
      segments: [{ text: "The cap is 12 months of fees, not 24.", sources: [1], quote: "The liability cap is 12 months of fees." }],
    });
    const citation = done.citations[0]!;
    assert.equal(citation.highlight, "The liability cap is 12 months of fees.");
    assert.ok(citation.snippet.includes(citation.highlight!));
    assert.ok(citation.snippet.length <= 602);
  });
});
