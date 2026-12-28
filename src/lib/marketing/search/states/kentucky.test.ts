import { describe, expect, it } from "vitest";
import {
  account,
  actOf,
  bonusOf,
  CAMPUSES,
  counted,
  FIRST,
  GRADES,
  LAST,
  nextCampus,
  nextNotch,
  NOTCHES,
  ODD,
} from "./kentucky-kees";
import {
  campusSays,
  KENTUCKY,
  KENTUCKY_CARD,
  KENTUCKY_PAGE,
  nextSays,
  nextScore,
  scoreSays,
  verdict,
} from "./kentucky";

describe("the ruler", () => {
  it("is the state's table: every ACT point from 15 to 28, with the law's dollars", () => {
    expect(NOTCHES.map((n) => [n.from, n.act, n.pays])).toEqual([
      [830, 15, 36],
      [880, 16, 71],
      [920, 17, 107],
      [960, 18, 143],
      [990, 19, 179],
      [1030, 20, 214],
      [1060, 21, 250],
      [1100, 22, 286],
      [1130, 23, 321],
      [1160, 24, 357],
      [1200, 25, 393],
      [1230, 26, 428],
      [1260, 27, 464],
      [1300, 28, 500],
    ]);
  });

  it("has no gap and no overlap: each notch ends ten points under the next", () => {
    NOTCHES.forEach((n, i) => {
      expect(n.from % 10).toBe(0);
      expect(n.to).toBe(i < NOTCHES.length - 1 ? NOTCHES[i + 1].from - 10 : 1600);
    });
  });

  it("turns an SAT into an ACT point at each edge", () => {
    expect(actOf(820)).toBeNull();
    for (const n of NOTCHES) {
      expect(actOf(n.from)).toBe(n.act);
      expect(actOf(n.to)).toBe(n.act);
      expect(bonusOf(n.act)).toBe(n.pays);
    }
    expect(actOf(1600)).toBe(28);
    expect(bonusOf(36)).toBe(500);
    expect(bonusOf(14)).toBe(0);
    expect(bonusOf(null)).toBe(0);
  });

  it("counts 1080 as the lower of the two the state's table could mean", () => {
    expect(actOf(ODD.score)).toBe(ODD.counted);
    expect(ODD.printed).toBe(ODD.counted + 1);
  });

  it("uses whichever score stands higher", () => {
    expect(counted({ sat: 1000, act: null })).toMatchObject({ by: "sat", pays: 179 });
    expect(counted({ sat: 1000, act: 18 })).toMatchObject({ by: "sat", pays: 179 });
    expect(counted({ sat: 1000, act: 19 })).toMatchObject({ by: "both", pays: 179 });
    expect(counted({ sat: 1000, act: 24 })).toMatchObject({ by: "act", pays: 357 });
    expect(counted({ sat: 800, act: 16 })).toMatchObject({ by: "act", pays: 71 });
    expect(counted({ sat: 800, act: null })).toMatchObject({ by: "none", pays: 0 });
    expect(counted({ sat: 800, act: 14 })).toMatchObject({ by: "none", pays: 0 });
    expect(counted({ sat: 1500, act: 33 })).toMatchObject({ by: "both", pays: 500 });
  });

  it("names the next SAT score that would raise the bonus, past an ACT that already counts", () => {
    expect(nextNotch({ sat: 800, act: null })).toMatchObject({ togo: 30, adds: 36 });
    expect(nextNotch({ sat: 1000, act: null })).toMatchObject({ togo: 30, adds: 35 });
    // an ACT 24 already pays $357: only an SAT of 1200 or more would add to it
    expect(nextNotch({ sat: 1000, act: 24 })).toMatchObject({ togo: 200, adds: 36 });
    expect(nextNotch({ sat: 1290, act: null })).toMatchObject({ togo: 10, adds: 36 });
    expect(nextNotch({ sat: 1300, act: null })).toBeNull();
    expect(nextNotch({ sat: 900, act: 30 })).toBeNull();
  });
});

describe("the account", () => {
  it("adds four years of grades and the score", () => {
    expect(account(3.5, { sat: 1000, act: null })).toEqual({
      grades: 1500,
      score: 179,
      year: 1679,
      college: 6716,
    });
    expect(account(4, { sat: 1300, act: null })).toMatchObject({ year: 2500, college: 10000 });
    expect(account(2.5, { sat: 800, act: null })).toMatchObject({ year: 500, college: 2000 });
  });

  it("offers the law's own amounts for the four GPAs", () => {
    expect(GRADES).toEqual([
      [2.5, 125],
      [3, 250],
      [3.5, 375],
      [4, 500],
    ]);
    expect(KENTUCKY_PAGE.account.gpas.map(([gpa]) => gpa)).toEqual(GRADES.map(([gpa]) => gpa));
  });
});

describe("Kentucky's page", () => {
  it("says what a score counts as at each edge", () => {
    expect(scoreSays(820)).toBe(
      "You're 10 points from 830, where Kentucky's KEES bonus begins: $36 for each year of college."
    );
    expect(scoreSays(1000)).toBe(
      "In KEES, 1000 counts as an ACT 19: $179 for each year of college. 30 more points reach 1030, which pays $214."
    );
    expect(scoreSays(1300)).toBe(
      "In KEES, 1300 counts as an ACT 28 or above: $500 for each year of college. That is the top of the bonus. 10 more points reach 1310, the score for EKU's $9,000 award."
    );
    expect(scoreSays(1600)).not.toMatch(/more points|undefined|null/);
  });

  it("hands on the next notch, then the next university's score, then nothing", () => {
    expect([800, 1000, 1290, 1300, 1310, 1360].map((sat) => nextScore({ sat, act: null }))).toEqual(
      [830, 1030, 1300, 1310, 1360, null]
    );
    expect(nextScore({ sat: 1000, act: 24 })).toBe(1200);
  });

  it("says which score the state uses", () => {
    expect(verdict({ sat: 1240, act: 24 })).toBe(
      "KEES counts your SAT. 1240 stands at ACT 26, above your ACT 24: $428 for each year of college."
    );
    expect(verdict({ sat: 1000, act: 24 })).toBe(
      "KEES counts your ACT 24: $357 for each year of college. Your SAT stands at ACT 19."
    );
    expect(verdict({ sat: 800, act: 16 })).toContain("Your SAT stands below the first notch.");
    expect(verdict({ sat: 1000, act: 19 })).toContain("the same notch, ACT 19");
    expect(verdict({ sat: 800, act: null })).toContain("Neither score is on the ruler yet");
    expect(verdict({ sat: 1000, act: null })).toBe(
      "KEES counts your SAT. 1000 stands at ACT 19: $179 for each year of college."
    );
    expect(nextSays({ sat: 1240, act: 24 })).toBe(
      "20 more SAT points reach 1260, which stands at ACT 27: $464, $36 more a year."
    );
    expect(nextSays({ sat: 1400, act: null })).toBeNull();
  });

  it("measures a score against each university's, in order", () => {
    expect(CAMPUSES.map((c) => c.score)).toEqual([1230, 1300, 1310, 1360]);
    expect(nextCampus(1220)?.score).toBe(1230);
    expect(nextCampus(1300)?.score).toBe(1310);
    expect(nextCampus(1360)).toBeNull();
    expect(campusSays(1300, 1310)).toBe("10 points to go");
    expect(campusSays(1310, 1310)).toBe("Your score is there");
    const sources = KENTUCKY.sources.map(([, url]) => url);
    for (const c of CAMPUSES) {
      expect(c.url).toMatch(/^https:\/\/[^/]+\.edu\//);
      expect(sources).toContain(c.url);
    }
  });

  it("promises no school SAT in 2027, and says which test the state gives", () => {
    const words = JSON.stringify(KENTUCKY_PAGE);
    expect(words).toContain("In spring 2027 it is the ACT.");
    expect(words).not.toMatch(/SAT (at|in) school in (spring )?2027|free SAT/i);
  });

  it("its share picture shows where the bonus begins, its middle and its top", () => {
    expect(KENTUCKY_CARD.rows.map((r) => [r.score, r.about])).toEqual([
      [String(FIRST.from), "$36 for each year of college"],
      ["1060", "$250 for each year of college"],
      [String(LAST.from), "$500 for each year of college"],
    ]);
  });

  it("never says the SAT isn't needed, and has no dash for show", () => {
    const words = JSON.stringify(KENTUCKY_PAGE);
    expect(words).not.toMatch(/test.optional|not (needed|required)|—/i);
    expect(words).toContain(KENTUCKY.checked);
  });
});
