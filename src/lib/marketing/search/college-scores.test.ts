import { describe, expect, it } from "vitest";
import {
  COLLEGE_COUNT,
  COLLEGE_SCORES,
  COLLEGES,
  findColleges,
  goalFor,
  placeOf,
  readScore,
} from "./college-scores";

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
    expect(COLLEGE_SCORES.aim("Rice University", 1553, 1200)).toMatch(/353 points to go/);
  });

  it("says plainly that an average is not a cutoff", () => {
    expect(COLLEGE_SCORES.read.items[0][1]).toMatch(/isn't a cutoff/);
  });
});
