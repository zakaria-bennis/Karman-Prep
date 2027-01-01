import { describe, expect, it } from "vitest";
import { dayWords, dueWords, longDay, namesApart, nudgeLine, pieceLine } from "./piece";

const TODAY = "2026-12-22"; // a Tuesday

describe("a piece of homework in its student's words", () => {
  it("names the day as they would say it", () => {
    expect(dayWords(TODAY, TODAY)).toBe("today");
    expect(dayWords("2026-12-23", TODAY)).toBe("tomorrow");
    expect(dayWords("2026-12-25", TODAY)).toBe("Friday");
    // a week from today is no longer "Tuesday": that would read as today
    expect(dayWords("2026-12-29", TODAY)).toBe("Dec 29");
    expect(dayWords("2026-12-18", TODAY)).toBe("Dec 18");
  });

  it("says due, or was due once it is past", () => {
    expect(dueWords("2026-12-25", TODAY)).toBe("due Friday");
    expect(dueWords("2026-12-18", TODAY)).toBe("was due Dec 18");
    expect(pieceLine(8, "2026-12-23", TODAY)).toBe("8 questions, due tomorrow");
  });
});

describe("what a nudge says of homework", () => {
  it("is due today and later, and was due once its day has passed", () => {
    expect(nudgeLine("Circles", "2026-12-04", "2026-12-04")).toBe("Circles is due December 4.");
    expect(nudgeLine("Circles", "2026-12-04", "2026-12-05")).toBe("Circles was due December 4.");
  });
});

it("a day in another year has its year", () => {
  expect(dueWords("2030-01-01", "2026-12-31")).toBe("due Jan 1, 2030");
  expect(dueWords("2026-12-20", "2026-12-31")).toBe("was due Dec 20");
  expect(dueWords("2027-01-02", "2026-12-31")).toBe("due Saturday");
  expect(longDay("2030-01-01", "2026-12-31")).toBe("January 1, 2030");
  expect(longDay("2026-12-20", "2026-12-31")).toBe("December 20");
});

it("two pieces of homework of one name are told apart: for whom, or when they were set", () => {
  const work = (id: string, day: string, of: number, few = false) => ({
    id,
    title: "Practice: Percentages",
    created_at: `2026-12-${day}T18:00:00Z`,
    of,
    student_user_ids: few ? ["u"] : null,
  });
  const names = (...x: Parameters<typeof namesApart>[0]) => [...namesApart(x).values()];
  expect(names(work("a", "10", 20))).toEqual(["Percentages"]);
  expect(names(work("a", "10", 20), work("b", "12", 2, true))).toEqual([
    "Percentages",
    "Percentages, for 2 students",
  ]);
  expect(names(work("a", "10", 20), work("b", "12", 20))).toEqual([
    "Percentages, set Dec 10",
    "Percentages, set Dec 12",
  ]);
});
