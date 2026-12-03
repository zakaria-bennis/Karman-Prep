import { describe, expect, it } from "vitest";
import { questionClaimGaps } from "./question-claims";

const bank = { claimedMinimum: 10000, practiceCount: 5000, proExtraCount: 2400 };

describe("question claims against the live bank", () => {
  it("flags each claim the live counts fall short of (the 2026-11-29 count)", () => {
    const gaps = questionClaimGaps(bank, { practiceSet: 4897, allPractice: 7320 });
    expect(gaps.map((g) => g.ok)).toEqual([false, false, true]);
    expect(gaps[1]).toMatchObject({ claimed: 5000, live: 4897 });
  });
  it("passes when the bank holds every claim", () => {
    const gaps = questionClaimGaps(bank, { practiceSet: 5000, allPractice: 10400 });
    expect(gaps.every((g) => g.ok)).toBe(true);
  });
});
