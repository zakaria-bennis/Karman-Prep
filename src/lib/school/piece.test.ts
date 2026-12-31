import { describe, expect, it } from "vitest";
import { dayWords, dueWords, nudgeLine, pieceLine } from "./piece";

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
