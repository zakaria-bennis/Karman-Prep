import { describe, expect, it } from "vitest";
import { startReviewLine, startReviewLineFor, startReviewOtherLine } from "./start-words";

/** The Status card in review tells a family only what they did: the founder's report sentence when
 *  they sent a report, never after a placement exam or a void (review of PR 472, 2026-12-09). */
describe("the in-review sentence", () => {
  it("speaks of a score report only when one was sent", () => {
    expect(startReviewLineFor("report", "Ana")).toBe(startReviewLine("Ana"));
    expect(startReviewLineFor("report", "Ana")).toMatch(/score report/);
  });

  it("never speaks of a score report without a report row", () => {
    for (const why of ["placement", "voided", null] as const) {
      expect(startReviewLineFor(why, "Ana")).toBe(startReviewOtherLine("Ana"));
      expect(startReviewLineFor(why, "Ana")).not.toMatch(/report/i);
    }
  });
});
