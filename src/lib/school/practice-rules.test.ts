// The rules of a practice in class: its time, the names a teacher looks for, and the questions by accuracy.
import { describe, expect, it } from "vitest";
import {
  clockWords,
  isLive,
  isNamed,
  practiceEnds,
  ranked,
  beforeOf,
  classMove,
  missedMost,
  type Marked,
} from "./practice-rules";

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
  it("finds a letter that is no accent, and a name without its apostrophe", () => {
    expect(isNamed("S\u00f8ren Rossi", "soren")).toBe(true);
    expect(isNamed("Liam O\u2019Neil", "oneil")).toBe(true);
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

describe("the class before and now", () => {
  const student = (right: number, before: [number, number], asked = 10): Marked => ({
    right,
    asked,
    done: asked === 10,
    before: { right: before[0], asked: before[1] },
  });
  const many = (n: number, s: Marked) => Array.from({ length: n }, () => s);

  it("compares the same students, each counted once", () => {
    // the one with 20 earlier answers weighs no more than the one with 4
    const all = [student(6, [4, 20]), student(8, [2, 4]), student(4, [2, 4])];
    expect(classMove(all)).toEqual({ now: 60, before: 40, up: 2, of: 3 });
  });
  it("leaves out of it those with nothing before, or too little now", () => {
    const all = [...many(6, student(8, [2, 4])), student(0, [0, 0]), student(0, [4, 4], 1)];
    expect(classMove(all)).toEqual({ now: 80, before: 50, up: 6, of: 6 });
  });
  it("says nothing of before with too few students or too few of the class", () => {
    expect(classMove(many(2, student(8, [2, 4])))).toMatchObject({ before: null, up: null, of: 2 });
    const few = [...many(3, student(10, [0, 4])), ...many(7, student(5, [0, 3]))];
    expect(classMove(few)).toEqual({ now: 65, before: null, up: null, of: 10 });
  });
  it("is nothing when nobody answered", () => {
    expect(classMove([student(0, [2, 4], 0)])).toBeNull();
  });
  it("takes before from the last answers ahead of the start, never the practice's own", () => {
    const start = "2026-12-30T15:00:00Z";
    const at = (days: number, correct: boolean) => ({
      at: new Date(Date.parse(start) - days * 86_400_000).toISOString(),
      correct,
    });
    expect(beforeOf([at(1, true), at(0, true), at(-1, true), at(61, true)], start)).toEqual({
      right: 1,
      asked: 1,
    });
    const long = Array.from({ length: 30 }, (_, i) => at(i + 1, i < 5));
    expect(beforeOf(long, start)).toEqual({ right: 5, asked: 20 });
  });
  it("goes over the three most missed again, never one everyone had right", () => {
    const q = (no: number, right: number) => ({ no, right, asked: 10 });
    expect(missedMost([q(1, 9), q(2, 3), q(3, 5), q(4, 4)]).map((x) => x.no)).toEqual([2, 4, 3]);
    expect(missedMost([q(1, 10), q(2, 9)]).map((x) => x.no)).toEqual([2]);
  });
  it("puts a question two missed before one missed by the only student who reached it", () => {
    const q = (no: number, right: number, asked: number) => ({ no, right, asked });
    expect(missedMost([q(1, 1, 3), q(4, 0, 1), q(5, 0, 1), q(6, 0, 1)]).map((x) => x.no)).toEqual([
      1, 4, 5,
    ]);
  });
});
