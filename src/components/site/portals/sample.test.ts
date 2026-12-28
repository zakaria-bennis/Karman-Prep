import { describe, expect, it } from "vitest";
import { toneOf } from "./Roster";
import { WALL, practice, rosterOf } from "./sample";

// The website's portal pictures are drawn from made-up students, but every figure on them must be one
// the real portals could show (founder, 2026-12-17): these hold the sums to that.
describe("the sample rosters", () => {
  const school = rosterOf(WALL, ["Period 2", "Period 4", "Period 6"], 3);

  it("are the same every time, with names not repeated", () => {
    expect(rosterOf(WALL, ["Period 2", "Period 4", "Period 6"], 3)).toEqual(school);
    expect(new Set(school.map((s) => s.name)).size).toBe(school.length);
  });

  it("only call a student quiet who has had a week without practice, and keep the days honest", () => {
    for (const s of school) {
      expect(s.days).toHaveLength(14);
      // the days since the last practice are days with none
      for (let i = 0; i < Math.min(s.since, 14); i++) expect(s.days[13 - i]).toBe(0);
      if (s.since < 14) expect(s.days[13 - s.since]).toBeGreaterThan(0);
      // by now is never more than the day
      s.byNow.forEach((m, i) => expect(m).toBeLessThanOrEqual(s.days[i]));
      s.questions.forEach((q, i) => expect(q > 0).toBe(s.days[i] > 0));
      expect(s.since <= 2 || s.since > 7).toBe(true);
    }
    expect(school.filter((s) => s.since > 7).length).toBe(3);
  });

  it("start today's practice without changing the days before", () => {
    const s = school.find((x) => x.since === 1)!;
    const after = practice(s, 12);
    expect(after.since).toBe(0);
    expect(after.days.slice(0, 13)).toEqual(s.days.slice(0, 13));
    expect(after.days[13]).toBe(12);
    expect(after.byNow[13]).toBe(12);
  });
});

it("colors a tile's line by its word, never against it", () => {
  expect(toneOf("On track")).toBe("up");
  expect(toneOf("Stuck")).toBe("down");
  expect(toneOf("Quiet")).toBe("rest");
});

it("fills every row of the wall: five across, three, and two", () => {
  for (const across of [5, 3, 2]) expect(WALL % across).toBe(0);
});
