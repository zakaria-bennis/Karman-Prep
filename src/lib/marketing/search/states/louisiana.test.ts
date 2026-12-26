// Louisiana's money: the totals the state prints itself, the awards at each edge, and what a late score costs.
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LOUISIANA_CARD, LOUISIANA_PAGE, nextScore, scoreSays } from "./louisiana";
import { nextTops, OWN, ownOf, termsOf, TOPS, topsOf } from "./louisiana-tops";

const at = { school: "lsu", when: "april", gpa: 3.5 } as const;

describe("TOPS", () => {
  it("matches the state's own examples at LSU, by April and from a June score", () => {
    // LOSFA's questions and answers, Q-16: $29,851.92, $27,520.43, $31,451.92 and $28,920.43
    expect(termsOf(0, "lsu", "april").total).toBe(29_852);
    expect(termsOf(1, "lsu", "june").total).toBe(27_520);
    expect(termsOf(1, "lsu", "april").total).toBe(31_452);
    expect(termsOf(2, "lsu", "june").total).toBe(28_920);
  });
  it("matches the yearly amounts Louisiana Tech prints, and takes two quarters off", () => {
    expect([0, 1, 2, 3].map((i) => termsOf(i, "tech", "april").total / 4)).toEqual([
      5553, 5953, 6353, 10_734,
    ]);
    expect(termsOf(0, "tech", "june")).toMatchObject({ terms: 3, paid: 10, total: 18_510 });
  });
  it("takes both the score and the grades", () => {
    expect(topsOf({ ...at, score: 1020 }).award).toBeNull();
    expect(topsOf({ ...at, score: 1030 }).award?.level).toBe("opportunity");
    expect(topsOf({ ...at, score: 1390 }).award?.level).toBe("excellence");
    expect(topsOf({ ...at, score: 1600, gpa: 2.5 }).award?.level).toBe("opportunity");
    expect(topsOf({ ...at, score: 1600, gpa: 3.25 }).award?.level).toBe("performance");
  });
  it("names a next score only where it pays more", () => {
    expect(nextTops({ ...at, score: 1000 })).toMatchObject({ award: TOPS[0], more: 29_852 });
    expect(nextTops({ ...at, score: 1260 })).toMatchObject({ award: TOPS[3] });
    expect(nextTops({ ...at, score: 1200, gpa: 3.25 })).toBeNull();
    expect(nextTops({ ...at, score: 1390 })).toBeNull();
  });
  it("says only what is true about a late score", () => {
    // Honors from June pays less than Opportunity from March: at LSU, which is all the page says
    expect(termsOf(2, "lsu", "june").total).toBeLessThan(termsOf(0, "lsu", "april").total);
    for (const school of ["lsu", "lafayette", "tech"] as const)
      expect(termsOf(3, school, "june").total).toBeGreaterThan(termsOf(2, school, "april").total);
  });
});

it("the score box is right at each edge", () => {
  expect(scoreSays(1020)).toContain("10 points from 1030");
  for (const { sat, name } of TOPS) expect(scoreSays(sat)).toContain(`meets the score for ${name}`);
  expect(scoreSays(1380)).toContain("10 more points reach 1390, for TOPS Excellence");
  expect(scoreSays(1600)).not.toMatch(/more points|undefined/);
  expect([1000, 1030, 1390].map(nextScore)).toEqual([1030, 1130, null]);
});

it("each university's own money goes up with the score, and its logo is there", () => {
  for (const own of OWN) {
    for (const key of ["score", "pays"] as const) {
      const all = own.steps.map((s) => s[key]);
      expect(all).toEqual([...all].sort((a, b) => a - b));
    }
    expect(ownOf(own, own.steps[0].score - 10)).toEqual({ now: null, next: own.steps[0] });
    expect(ownOf(own, 1600).next).toBeNull();
    for (const hour of ["", "night/"])
      if (own.logo) expect(existsSync(`public/site/schools/${hour}${own.logo}.svg`)).toBe(true);
  }
  // $3,000 and $2,000 for housing, eight times, without the pay of its optional job
  expect(ownOf(OWN[0], 1420).now?.pays).toBe((3000 + 2000) * 8);
});

it("never says the SAT isn't needed", () => {
  expect(JSON.stringify([LOUISIANA_PAGE, LOUISIANA_CARD])).not.toMatch(
    /test.optional|not (needed|required)|—/i
  );
});
