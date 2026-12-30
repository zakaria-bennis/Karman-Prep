// The rules of a practice in class: its time, the names a teacher looks for, and the questions by accuracy.
import { describe, expect, it } from "vitest";
import { clockWords, isLive, isNamed, practiceEnds, ranked } from "./practice-rules";

const at = Date.parse("2026-12-30T15:00:00Z");
const p = { practice_started_at: "2026-12-30T15:00:00Z", practice_minutes: 15 };

describe("its time", () => {
  it("runs from its start for its minutes, and stops when the teacher ends it", () => {
    expect(practiceEnds(p)).toBe(at + 15 * 60_000);
    expect(isLive(p, at + 14 * 60_000)).toBe(true);
    expect(isLive(p, at + 15 * 60_000)).toBe(false);
    expect(isLive({ ...p, practice_ended_at: "2026-12-30T15:05:00Z" }, at + 6 * 60_000)).toBe(
      false
    );
  });
  it("is never live for homework", () => {
    expect(practiceEnds({})).toBeNull();
    expect(isLive({ practice_started_at: null }, at)).toBe(false);
  });
  it("reads as a clock, and never below nothing", () => {
    expect(clockWords(580_000)).toBe("9:40");
    expect(clockWords(9_001)).toBe("0:10");
    expect(clockWords(-5_000)).toBe("0:00");
  });
});

describe("finding a student", () => {
  const name = "Camila Fernanda Echeverría-Solórzano";
  it("takes any part of a name, in any order, without its accents", () => {
    for (const asked of ["cam", "echeverria", "solorz", "fernanda cam", "", " "])
      expect(isNamed(name, asked)).toBe(true);
  });
  it("does not take letters from inside a name", () => {
    expect(isNamed(name, "nanda")).toBe(false);
    expect(isNamed(name, "camila diaz")).toBe(false);
  });
});

describe("the questions", () => {
  const q = (no: number, right: number, asked = 10) => ({ no, right, asked });
  it("come by accuracy, the lowest first, a tie as asked, and those nobody answered last", () => {
    const all = [q(1, 9), q(2, 0, 0), q(3, 4), q(4, 4), q(5, 0)];
    expect(ranked(all, "accuracy").map((x) => x.no)).toEqual([5, 3, 4, 1, 2]);
    expect(ranked(all, "order").map((x) => x.no)).toEqual([1, 2, 3, 4, 5]);
  });
});
