import { describe, expect, it } from "vitest";
import {
  closesOn,
  nextUp,
  place,
  reach,
  SCORES,
  switchedOn,
  windowFor,
  WINDOWS,
} from "./tennessee-windows";
import {
  nextScore,
  paysSays,
  scoreSays,
  TENNESSEE,
  TENNESSEE_CARD,
  TENNESSEE_PAGE,
} from "./tennessee";

const at = (by: string, name: string) => WINDOWS.find((w) => w.by === by && w.name === name)!;
const HOPE = at("The state", "HOPE Scholarship");
const MERIT = at("The state", "General Assembly Merit Scholarship");
const VOLUNTEER = at("UT Knoxville", "Volunteer Scholarship");
const ADMISSION = at("UT Knoxville", "Guaranteed admission");
const MEMPHIS = at("Memphis", "Merit scholarship");
const TECH = at("Tennessee Tech", "Presidential Scholars");
const MTSU = at("Middle Tennessee", "Guaranteed scholarship");
const ETSU = at("East Tennessee State", "Academic Performance Scholarship");
/** The day the page was checked: a senior's December, a junior's too. */
const TODAY = "2026-12-27";

describe("the windows", () => {
  it("hold each source's own scores and dollars", () => {
    expect(HOPE.steps).toEqual([[1060, 4500]]);
    expect(MERIT.steps).toEqual([[1330, 1000]]);
    expect(ADMISSION.steps).toEqual([[1160, 0]]);
    expect(VOLUNTEER.steps).toEqual([
      [1300, 3000],
      [1360, 5000],
      [1490, 9000],
    ]);
    expect(MEMPHIS.steps.map(([score]) => score)).toEqual([1100, 1160, 1300, 1390]);
    expect(MEMPHIS.steps.map(([, pays]) => pays)).toEqual([3500, 5000, 6000, 7000]);
    expect(TECH.steps.at(-1)).toEqual([1570, 10000]);
    expect(MTSU.steps).toEqual([[1100, 3500]]);
    expect(ETSU.steps[0]).toEqual([1200, 2000]);
  });

  it("every score is one the SAT gives, rising with the money", () => {
    for (const w of WINDOWS) {
      const scores = w.steps.map(([score]) => score);
      const pays = w.steps.map(([, money]) => money);
      expect(scores).toEqual([...scores].sort((a, b) => a - b));
      expect(pays).toEqual([...pays].sort((a, b) => a - b));
      for (const score of scores) expect(score % 10).toBe(0);
    }
  });

  it("are listed in the order they close, the state's last", () => {
    const ends = WINDOWS.map((w) => reach(w, 2027));
    expect(ends).toEqual([...ends].sort((a, b) => a - b));
    expect(WINDOWS.map((w) => closesOn(w, 2027))).toEqual([
      "2026-11-01",
      "2026-12-01",
      "2026-12-31",
      "2027-01-15",
      "2027-03-01",
      null,
      null,
      null,
    ]);
    // a year on for the class of 2028
    expect(closesOn(VOLUNTEER, 2028)).toBe("2027-12-31");
    expect(closesOn(TECH, 2028)).toBe("2028-01-15");
    expect(closesOn(HOPE, 2028)).toBeNull();
  });

  it("place a day in senior year: August is the start, a junior's winter is before it", () => {
    expect(place("2026-08-01", 2027)).toBe(0);
    expect(place("2027-08-01", 2027)).toBe(1);
    expect(place(TODAY, 2027)).toBeCloseTo(148 / 365, 5);
    expect(place(TODAY, 2028)).toBeLessThan(0);
    expect(reach(ADMISSION, 2027)).toBeCloseTo(92 / 365, 5);
    expect(reach(HOPE, 2027)).toBe(1);
  });

  it("a step is on at its score and not ten points under it", () => {
    for (const w of WINDOWS)
      for (const [score, pays] of w.steps) {
        const student = { year: 2028, today: TODAY } as const;
        expect(windowFor(w, { ...student, score }).on).toEqual([score, pays]);
        expect(windowFor(w, { ...student, score: score - 10 }).next).toEqual([score, pays]);
        expect(windowFor(w, { ...student, score: score - 10 }).togo).toBe(10);
      }
  });

  it("in late December a senior's new score still counts at Tech, Memphis, ETSU and for the state", () => {
    const open = WINDOWS.filter(
      (w) => windowFor(w, { score: 1000, year: 2027, today: TODAY }).open
    );
    expect(open).toEqual([VOLUNTEER, TECH, MEMPHIS, ETSU, HOPE, MERIT]);
    // on the last day it still counts, and the day after it does not
    expect(windowFor(MEMPHIS, { score: 1000, year: 2027, today: "2027-03-01" }).open).toBe(true);
    expect(windowFor(MEMPHIS, { score: 1000, year: 2027, today: "2027-03-02" }).open).toBe(false);
    // for a junior on the same day, every one is open
    expect(WINDOWS.every((w) => windowFor(w, { score: 1000, year: 2028, today: TODAY }).open)).toBe(
      true
    );
  });

  it("counts what is on", () => {
    expect([1050, 1060, 1100, 1200, 1300, 1330, 1600].map(switchedOn)).toEqual([
      0, 1, 3, 6, 7, 8, 8,
    ]);
  });

  it("names the nearest score that still adds something, and skips a window that has closed", () => {
    const junior = { year: 2028, today: TODAY } as const;
    expect(nextUp({ ...junior, score: 1000 })).toMatchObject({ window: HOPE, togo: 60 });
    // 1160 opens UT's guaranteed admission and raises Memphis: the one that pays is named
    expect(nextUp({ ...junior, score: 1130 })).toMatchObject({ window: MEMPHIS, togo: 30 });
    expect(nextUp({ ...junior, score: 1290 })).toMatchObject({ window: MEMPHIS, togo: 10 });
    expect(nextUp({ ...junior, score: 1570 })).toBeNull();
    // a senior in spring: only ETSU and the state still count a new score
    const senior = { year: 2027, today: "2027-04-01" } as const;
    expect(nextUp({ ...senior, score: 1000 })).toMatchObject({ window: HOPE, togo: 60 });
    expect(nextUp({ ...senior, score: 1100 })).toMatchObject({ window: ETSU, togo: 100 });
    expect(nextUp({ ...senior, score: 1300 })).toMatchObject({ window: MERIT, togo: 30 });
    expect(nextUp({ ...senior, score: 1400 })).toBeNull();
  });
});

describe("Tennessee's page", () => {
  it("says what a step pays", () => {
    expect(paysSays(HOPE, HOPE.steps[0])).toBe("up to $4,500 a year");
    expect(paysSays(MERIT, MERIT.steps[0])).toBe("up to $1,000 a year on top of HOPE");
    expect(paysSays(MTSU, MTSU.steps[0])).toBe("at least $3,500 a year");
    expect(paysSays(VOLUNTEER, VOLUNTEER.steps[2])).toBe("$9,000 a year");
    expect(paysSays(ADMISSION, ADMISSION.steps[0])).toBe("guaranteed admission");
  });

  it("the score box counts what is on and names the next score", () => {
    expect(SCORES[0]).toBe(1060);
    expect([1000, 1060, 1570, 1600].map(nextScore)).toEqual([1060, 1100, null, null]);
    expect(scoreSays(1000)).toBe(
      "1000 is under the first score on this page. 60 more points reach 1060, where the state's HOPE Scholarship pays up to $4,500 a year."
    );
    expect(scoreSays(1100)).toBe(
      "1100 switches on 3 of the 8 awards on this page. 30 more points reach 1130, where Tennessee Tech's Presidential Scholars pays $3,000 a year."
    );
    expect(scoreSays(1150)).toContain(
      "reach 1160, where UT Knoxville's guaranteed admission starts."
    );
    expect(scoreSays(1600)).toBe("1600 switches on 8 of the 8 awards on this page.");
  });

  it("links each window to its own official page, and lists it among the sources", () => {
    const sources = TENNESSEE.sources.map(([, url]) => url);
    for (const w of WINDOWS) {
      expect(w.url).toMatch(/^https:\/\/([^/]+\.)?(edu|collegefortn\.org)\//);
      expect(sources).toContain(w.url);
    }
  });

  it("offers both classes, and a line for each of the twelve months", () => {
    expect(TENNESSEE_PAGE.windows.years.map(([year]) => year)).toEqual([2027, 2028]);
    expect(TENNESSEE_PAGE.windows.months).toHaveLength(12);
  });

  it("its share picture shows three of the scores", () => {
    expect(TENNESSEE_CARD.rows.map((r) => r.score)).toEqual(["1060", "1160", "1300"]);
  });

  it("never says the SAT isn't needed, and has no dash for show", () => {
    const words = JSON.stringify([TENNESSEE_PAGE, WINDOWS]);
    expect(words).not.toMatch(/test.optional|not (needed|required)|—/i);
    expect(JSON.stringify(TENNESSEE_PAGE)).toContain(TENNESSEE.checked);
  });
});
