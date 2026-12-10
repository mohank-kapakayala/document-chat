import { describe, expect, it } from "vitest";
import type { Citation } from "@/lib/contracts";
import { linkCitationMarkers } from "./citations";

const cite = (index: number): Citation => ({
  index,
  chunkId: `c${index}`,
  documentId: "d1",
  versionId: "v1",
  versionNumber: 1,
  documentName: "Lease.pdf",
  page: index,
  snippet: "…",
  status: "active",
});

describe("linkCitationMarkers", () => {
  it("links markers that have a matching citation", () => {
    expect(linkCitationMarkers("Notice is 60 days [1].", [cite(1)])).toBe(
      "Notice is 60 days [1](#cite-1).",
    );
  });

  it("drops markers the server did not back with a citation", () => {
    expect(linkCitationMarkers("Fact A [1]. Invented B [3].", [cite(1)])).toBe(
      "Fact A [1](#cite-1). Invented B.",
    );
  });

  it("drops every marker when the answer has no citations", () => {
    expect(linkCitationMarkers("Claim [1] and [2].", [])).toBe("Claim and.");
  });

  it("renders pending chips while citations have not arrived", () => {
    expect(linkCitationMarkers("Claim [2]", null)).toBe("Claim [2](#cite-pending-2)");
  });

  it("leaves real markdown links and non-numeric brackets alone", () => {
    const text = "See [the docs](https://example.com) and [note].";
    expect(linkCitationMarkers(text, [])).toBe(text);
  });
});
