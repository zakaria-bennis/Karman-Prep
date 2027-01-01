import { describe, expect, it } from "vitest";
import { failedFor, saidFor } from "./review-words";

/** The admin is told what the verdict did to the guarantee's start, never a bare "Marked real." when
 *  no start was set (PR 472 review, Medium 3). */
describe("saidFor", () => {
  it("says whether a start was set, and if not, why", () => {
    expect(saidFor("real", { ok: true, start: "set", score: 1180 })).toBe(
      "Marked real. Guarantee start set at 1180."
    );
    expect(saidFor("real", { ok: true, start: "already", isStart: true })).toMatch(
      /already the guarantee start/
    );
    expect(saidFor("real", { ok: true, start: "already", isStart: false })).toMatch(/It stays/);
    expect(saidFor("real", { ok: true, start: "none", why: "no_total" })).toMatch(/no total/);
    expect(saidFor("real", { ok: true, start: "none", why: "voided" })).toMatch(/was voided/);
  });

  it("tells the admin when a fake report is the start", () => {
    expect(saidFor("fake", { ok: true, isStart: true })).toMatch(
      /press Void the start on the student/
    );
    expect(saidFor("fake", { ok: true, isStart: false })).toBe("Marked fake.");
  });

  it("says nothing was saved when the numbers changed under the admin", () => {
    expect(failedFor({ ok: false, why: "changed" })).toMatch(/numbers on this report changed/);
    expect(failedFor({ ok: false })).toBe("It could not be saved. Nothing was changed.");
  });
});
