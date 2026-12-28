import { describe, expect, it } from "vitest";
import {
  COLLEGE_COUNT,
  COLLEGE_SCORES,
  COLLEGES,
  findColleges,
  goalFor,
  placeOf,
  readScore,
  scoreDigits,
  searchNote,
  startsScore,
} from "./college-scores";
import { ABSENT, SHORT_NAMES } from "./college-names";

describe("the college scores page", () => {
  it("lists every college once, highest average first", () => {
    expect(COLLEGES).toHaveLength(COLLEGE_COUNT);
    expect(new Set(COLLEGES.map((c) => c.id)).size).toBe(COLLEGE_COUNT);
    COLLEGES.slice(1).forEach((c, i) => expect(c.sat).toBeLessThanOrEqual(COLLEGES[i].sat));
  });

  it("reads only a score the SAT can give", () => {
    expect(["1280", " 400 ", "1600", "1284"].map(readScore)).toEqual([1280, 400, 1600, 1280]);
    expect(["", "12", "390", "1610", "abc", "12.5", "-900"].map(readScore)).toEqual(
      Array(7).fill(null)
    );
  });

  it("reads the digits an Arabic, Urdu, Hindi or Bengali keyboard types", () => {
    for (const typed of ["\u0661\u0662\u0669\u0660", "\u06F1\u06F2\u06F9\u06F0"])
      expect(scoreDigits(typed)).toBe("1290");
    for (const typed of ["\u0967\u0968\u096F\u0966", "\u09E7\u09E8\u09EF\u09E6"])
      expect(scoreDigits(typed)).toBe("1290");
    expect(scoreDigits("1,290 pts")).toBe("1290");
  });

  it("knows a score still being typed from one that cannot be", () => {
    for (const on of ["", "1", "12", "128", "160", "4", "45"])
      expect(startsScore(on), on).toBe(true);
    for (const off of ["0", "2", "39", "399", "161", "17", "1610"])
      expect(startsScore(off), off).toBe(false);
  });

  it("finds a college by part of its name, in one state or all", () => {
    expect(findColleges("texas austin", "").map((c) => c.name)).toEqual([
      "University of Texas at Austin",
    ]);
    expect(findColleges("", "TX").every((c) => c.state === "TX")).toBe(true);
    expect(findColleges("harvard", "TX")).toEqual([]);
  });

  it("places a score under every college whose average is above it", () => {
    expect(placeOf(1600, COLLEGES)).toBe(0);
    expect(placeOf(400, COLLEGES)).toBe(COLLEGE_COUNT);
    const at = placeOf(1280, COLLEGES);
    expect(COLLEGES[at - 1].sat).toBeGreaterThan(1280);
    expect(COLLEGES[at].sat).toBeLessThanOrEqual(1280);
  });

  it("sets a goal the SAT can give, and none for a student already there", () => {
    expect(goalFor(1507, 1200)).toBe(1510);
    expect(goalFor(1350, 1200)).toBe(1350);
    expect(goalFor(1200, 1200)).toBeNull();
    expect(COLLEGE_SCORES.aim("Rice University", 1553, 1200)).toMatch(
      /1553. That's 360 points to go/
    );
  });

  it("counts every gap to the goal, so in tens", () => {
    for (const c of COLLEGES)
      for (const score of [400, 1200, 1550]) {
        const goal = goalFor(c.sat, score);
        const points = COLLEGE_SCORES.aim(c.name, c.sat, score).match(/(\d+) points to go/)?.[1];
        expect(points, c.name).toBe(goal ? String(goal - score) : undefined);
        expect(Number(points ?? 0) % 10).toBe(0);
      }
  });

  it.each([
    ["MIT", "Massachusetts Institute of Technology"],
    ["ut austin", "University of Texas at Austin"],
    ["UPenn", "University of Pennsylvania"],
    ["Penn", "University of Pennsylvania"],
    ["UNC", "University of North Carolina at Chapel Hill"],
    ["UNC Charlotte", "University of North Carolina at Charlotte"],
    ["UVA", "University of Virginia"],
    ["USC", "University of Southern California"],
    ["NYU", "New York University"],
    ["Georgia Tech", "Georgia Institute of Technology"],
    ["Virginia Tech", "Virginia Polytechnic Institute and State University"],
    ["Ole Miss", "University of Mississippi"],
    ["Texas A&M", "Texas A&M University"],
    ["NC State", "North Carolina State University at Raleigh"],
    ["W.V.U.", "West Virginia University"],
    ["William and Mary", "William & Mary"],
    ["West Point", "United States Military Academy"],
    ["John Hopkins", "Johns Hopkins University"],
  ])("finds a college by the name students use: %s", (typed, name) => {
    expect(findColleges(typed, "")[0]?.name).toBe(name);
    expect(searchNote(typed, "")).toBeNull();
  });

  it("finds every college by its short names, and keeps them off the page", () => {
    for (const [id, names] of Object.entries(SHORT_NAMES)) {
      expect(
        findColleges(names, "").map((c) => c.id),
        names
      ).toContain(Number(id));
    }
    expect(findColleges("MIT", "")[0].name).not.toMatch(/MIT/);
  });

  it("says why a college is missing, and never sends anyone round again", () => {
    for (const typed of ["UCLA", "Berkeley", "uc san diego", "University of California"])
      expect(searchNote(typed, "")).toMatch(/University of California .* doesn't consider SAT/);
    expect(searchNote("Caltech", "")).toMatch(/no average SAT score/);
    expect(searchNote("Williams", "")).toMatch(/fewer than 4,000 students/);
    expect(searchNote("harvard", "TX")).toMatch(/No match in TX/);
    expect(searchNote("hogwarts", "")).toBe(COLLEGE_SCORES.none);
    for (const typed of ["", "u", "UW Madison"]) expect(searchNote(typed, "")).toBeNull();
    for (const { name, typed } of ABSENT)
      for (const t of typed) expect(searchNote(t, ""), t).toMatch(new RegExp(`^${name}`));
    // none of them is on the list after all
    const listed = COLLEGES.map((c) => c.name);
    for (const { name } of ABSENT) expect(listed).not.toContain(name.replace(/^The /, ""));
  });

  it("says plainly that an average is not a cutoff", () => {
    expect(COLLEGE_SCORES.source[0]).toMatch(/averages of admitted students, not cutoffs/);
  });
});
