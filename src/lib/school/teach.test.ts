// The rules behind Today: when one skill is a lesson for the class, when a mistake is shared, who is
// slipping or quiet, and never more than four rows.
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
import type { PracticeAnswer } from "@/lib/progress-glance/levels";
import { weekOf } from "./insights";
import {
  isQuiet,
  lessonBar,
  lessonFor,
  MOST_ROWS,
  needsYou,
  sharedMistake,
  slipOf,
  type Watched,
} from "./teach";

const NOW = new Date("2026-12-18T18:00:00Z");
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000).toISOString();
const LINEAR = "m-linear-functions";
const SLOPE = "m-slope-and-rate-of-change";
const answers = (skillId: string, pattern: string, d: number): PracticeAnswer[] =>
  [...pattern].map((c, i) => ({ skillId, correct: c === "T", at: daysAgo(d + i * 0.001) }));
const many = <T>(n: number, x: T): T[] => Array.from({ length: n }, () => x);

describe("the skill to teach", () => {
  it("needs one student in three, and at least three", () => {
    expect([1, 6, 9, 10, 24, 30].map(lessonBar)).toEqual([3, 3, 3, 4, 8, 10]);
  });

  it("names the skill once enough of the class misses it, and none before", () => {
    const misses = answers(LINEAR, "TFFF", 2);
    const fine = answers(LINEAR, "TTTT", 2);
    expect(lessonFor([...many(8, misses), ...many(16, fine)], NOW)).toMatchObject({
      state: "teach",
      skillId: LINEAR,
      name: "Linear functions",
      miss: 8,
    });
    // others practiced more than that one skill: enough to say that no lesson fits
    const wide = [...fine, ...answers(SLOPE, "TTTT", 3)];
    expect(lessonFor([...many(7, misses), ...many(17, wide)], NOW)).toEqual({ state: "calm" });
  });

  it("does not call a week calm when the class has met one skill and some miss it", () => {
    const class_ = [...many(3, answers(LINEAR, "FFFT", 1)), ...many(2, answers(LINEAR, "TTTF", 1))];
    expect(lessonFor([...class_, ...many(5, [])], NOW)).toEqual({ state: "early", practiced: 5 });
  });

  it("counts a miss as the portal does: four tries in two weeks, under half right", () => {
    // half right
    expect(lessonFor(many(6, answers(LINEAR, "TTFF", 2)), NOW)).toEqual({ state: "calm" });
    // three tries each say nothing yet: not that no lesson fits
    expect(lessonFor(many(6, answers(LINEAR, "FFF", 2)), NOW)).toEqual({
      state: "early",
      practiced: 6,
    });
    // older than two weeks: nobody practiced as far as this week can tell
    expect(lessonFor(many(6, answers(LINEAR, "FFFF", 15)), NOW)).toEqual({
      state: "early",
      practiced: 0,
    });
  });

  it("takes the most missed; a tie goes to the one done worst", () => {
    const both = [...answers(LINEAR, "TFFF", 1), ...answers(SLOPE, "FFFF", 2)];
    expect(lessonFor(many(4, both), NOW)).toMatchObject({ skillId: SLOPE, miss: 4 });
    expect(lessonFor([...many(3, both), answers(LINEAR, "FFFT", 1)], NOW)).toMatchObject({
      skillId: LINEAR,
      miss: 4,
    });
  });

  it("says it is too early while too few practiced, and for a class of two", () => {
    const misses = answers(LINEAR, "FFFF", 2);
    expect(lessonFor([...many(7, misses), ...many(17, [])], NOW)).toEqual({
      state: "early",
      practiced: 7,
    });
    expect(lessonFor(many(2, misses), NOW)).toEqual({ state: "early", practiced: 2 });
    expect(lessonFor([], NOW)).toEqual({ state: "early", practiced: 0 });
  });
});

describe("a shared mistake", () => {
  const picks = (...n: number[]) => n.map((picked) => ({ picked, given: "ABCD"[picked] ?? "" }));
  it("is one wrong answer that three picked, and half of those who missed it", () => {
    expect(sharedMistake(picks(2, 2, 2, 0, 1))).toEqual({ picked: 2, given: "C", count: 3 });
    expect(sharedMistake(picks(2, 2, 2, 0, 1, 3))).toEqual({ picked: 2, given: "C", count: 3 });
    expect(sharedMistake(picks(2, 2, 2, 0, 1, 3, 3))).toBeNull();
    expect(sharedMistake(picks(2, 2))).toBeNull();
    expect(sharedMistake([])).toBeNull();
  });

  it("counts a typed answer as it was typed, and never a blank", () => {
    const typed = (...given: string[]) => given.map((g) => ({ picked: -1, given: g }));
    expect(sharedMistake(typed("7", "7 ", "7", "9"))).toEqual({ picked: -1, given: "7", count: 3 });
    expect(sharedMistake(typed("1", "2", "3", "4"))).toBeNull();
    expect(sharedMistake(typed("", "", "", ""))).toBeNull();
  });
});

describe("a student who is slipping", () => {
  const week = (right: number, of: number, d: number) =>
    answers(LINEAR, "T".repeat(right) + "F".repeat(of - right), d);
  it("fell 20 points between two full weeks", () => {
    expect(slipOf([...week(14, 20, 9), ...week(8, 20, 2)], NOW)).toEqual({ from: 70, to: 40 });
    expect(slipOf([...week(14, 20, 9), ...week(10, 20, 2)], NOW)).toEqual({ from: 70, to: 50 });
    expect(slipOf([...week(14, 20, 9), ...week(11, 20, 2)], NOW)).toBeNull();
  });

  it("is not said from a week with little practice", () => {
    expect(slipOf([...week(19, 19, 9), ...week(0, 20, 2)], NOW)).toBeNull();
    expect(slipOf([...week(20, 20, 9), ...week(0, 19, 2)], NOW)).toBeNull();
    expect(slipOf([], NOW)).toBeNull();
  });
});

describe("a quiet student", () => {
  it("has not practiced for a week, and did not just join", () => {
    const joinedAt = daysAgo(40);
    const quiet = (own: PracticeAnswer[], joined = joinedAt) =>
      isQuiet({ week: weekOf(own, NOW), sinceAt: joined }, NOW);
    expect(quiet(answers(LINEAR, "T", 8))).toBe(true);
    expect(quiet(answers(LINEAR, "T", 2))).toBe(false);
    expect(quiet([])).toBe(true);
    expect(quiet([], daysAgo(1))).toBe(false);
  });
  it("is one the class pages do not count as practicing this week", () => {
    // the evening seven days ago: under 168 hours, and not one of the seven days that end today
    const own = answers(LINEAR, "T", 6.8);
    const week = weekOf(own, NOW);
    expect(week.answered).toBe(0);
    expect(isQuiet({ week, sinceAt: daysAgo(40) }, NOW)).toBe(true);
  });
});

describe("who needs their teacher", () => {
  const student = (id: string, over: Partial<Watched> = {}): Watched => ({
    seatId: `seat-${id}`,
    classId: "c1",
    userId: id,
    quiet: false,
    lastPracticedAt: daysAgo(1),
    slip: null,
    ...over,
  });
  const quiet = (id: string, d: number) =>
    student(id, { quiet: true, lastPracticedAt: daysAgo(d) });
  const slips = (id: string, from: number, to: number) => student(id, { slip: { from, to } });
  const who = (all: Watched[]) => {
    const { rows, together } = needsYou(all);
    return [rows.map((r) => r.userId), together.map((r) => r.userId)];
  };

  it("is nobody when all is well", () => {
    expect(who([student("a"), student("b")])).toEqual([[], []]);
  });

  it("puts the steepest slip first, then the longest quiet", () => {
    expect(
      who([quiet("q8", 8), slips("s20", 60, 40), quiet("q20", 20), slips("s40", 90, 50)])
    ).toEqual([["s40", "s20", "q20", "q8"], []]);
  });

  it("never fills more than four rows: the quiet ones become one", () => {
    const five = ["a", "b", "c", "d", "e"].map((id, i) => quiet(id, 8 + i));
    expect(who(five)).toEqual([[], ["e", "d", "c", "b", "a"]]);
    const slipping = [1, 2, 3, 4, 5].map((n) => slips(`s${n}`, 90, 60 - n));
    for (const all of [five, slipping, [...slipping, ...five], [...slipping, five[0]]]) {
      const { rows, together } = needsYou(all);
      expect(rows.length + (together.length ? 1 : 0)).toBeLessThanOrEqual(MOST_ROWS);
    }
    // a single quiet student keeps their name, and the last row
    expect(who([...slipping, five[0]])).toEqual([["s5", "s4", "s3", "a"], []]);
  });

  it("counts a student of two classes once", () => {
    expect(who([quiet("a", 9), { ...quiet("a", 9), classId: "c2", seatId: "other" }])).toEqual([
      ["a"],
      [],
    ]);
  });
});
