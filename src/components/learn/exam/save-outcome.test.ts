import { describe, expect, it } from "vitest";
import { saveOutcome } from "./save-outcome";

describe("an exam autosave's answer (data audit, 2026-12-04)", () => {
  it("retries a save the database or connection dropped", () => {
    expect(saveOutcome({ ok: false, error: "That did not go through." })).toBe("retry");
  });
  it("moves on when time ran out, and does not retry what will be refused again", () => {
    expect(saveOutcome({ ok: false, error: "Time is up for this part.", kind: "late" })).toBe(
      "late"
    );
    expect(saveOutcome({ ok: false, error: "This exam is not available", kind: "missing" })).toBe(
      "refused"
    );
  });
  it("a kept save is done", () => {
    expect(saveOutcome({ ok: true, value: { saved: 12 } })).toBe("saved");
  });
  it("an expired sign-in is not saved: sent again; refused input is not sent again", () => {
    expect(
      saveOutcome({ ok: false, error: "Sign in with a student account.", kind: "state" })
    ).toBe("retry");
    expect(saveOutcome({ ok: false, error: "That did not go through.", kind: "invalid" })).toBe(
      "invalid"
    );
  });
});
