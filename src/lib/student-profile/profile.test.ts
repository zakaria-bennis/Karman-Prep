// The profile against made-up students with one hidden problem each (made-up.ts). The numbers in stories.ts
// and profile.ts were set on students 1 to 30 of each kind; these are others.
import { describe, expect, it } from "vitest";
import { checkOf, checkPairs } from "./check";
import { madeUp, type Hidden } from "./made-up";
import { profileOf, type Habit } from "./profile";
import { readingOf, tell } from "./skill";

const EACH = 16;
const FROM = 1000;
const kinds = (hidden: Hidden) =>
  Array.from({ length: EACH }, (_, n) => profileOf(madeUp(hidden, FROM + n)).habits);
const share = (list: readonly (readonly Habit[])[], habit: Habit) =>
  list.filter((h) => h.includes(habit)).length / list.length;

describe("a hidden problem", () => {
  const HABITS: Habit[] = [
    "changes-hurt",
    "guesses",
    "runs-out",
    "timed-gap",
    "fades",
    "blanks",
    "slips",
    "typed",
  ];
  it.each(HABITS)("%s is found", (habit) => {
    expect(share(kinds(habit), habit)).toBeGreaterThanOrEqual(0.7);
  });
  it("is hardly ever named when there is none, and a fast, good student is not called a guesser", () => {
    for (const hidden of ["none", "fast-and-good"] as const) {
      const named = kinds(hidden);
      for (const habit of HABITS) expect(share(named, habit), habit).toBeLessThanOrEqual(0.13);
    }
  });
  it("is never named from one day", () => {
    for (const habit of HABITS) {
      const day = "2026-12-22";
      const answers = madeUp(habit, FROM).map((a) => ({ ...a, day }));
      expect(profileOf(answers).habits).toEqual([]);
    }
  });
});

it("is right nine times in ten when it calls an answer a guess", () => {
  let [said, wrong] = [0, 0];
  for (const hidden of ["none", "guesses", "fast-and-good", "runs-out"] as const) {
    const answers = madeUp(hidden, FROM);
    tell(answers).forEach((a, i) => {
      if (a.stories.guessed + a.stories["no-time"] < 0.5) return;
      said++;
      if (!["guessed", "no-time"].includes(answers[i].truth)) wrong++;
    });
  }
  expect(said).toBeGreaterThan(100);
  expect(wrong / said).toBeLessThan(0.1);
});

it("says 80% when it comes out right about eight times in ten", () => {
  const pairs = [0, 1, 2, 3].flatMap((n) =>
    checkOf(madeUp("none", FROM + n)).bands.flatMap((b) =>
      Array.from({ length: b.answers }, () => b)
    )
  );
  for (const b of checkPairs(pairs).bands.filter((x) => x.answers >= 200))
    expect(Math.abs(b.said - b.came)).toBeLessThan(0.08);
});

describe("one skill", () => {
  const of = (list: { ok: boolean; seconds: number }[]) =>
    readingOf(
      tell(
        list.map((x) => ({
          ...x,
          skillId: "m-circles",
          day: "2026-12-22",
          difficulty: 4,
          expected: 80,
        }))
      )
    );
  it("is not known when half of it was guessed right", () => {
    const quick = (ok: boolean) => ({ ok, seconds: 6 });
    expect(of([true, false, true, false, false, true, true, false].map(quick))).toBe("guessing");
  });
  it("is rushing, not guessing, when they get it once they take their time", () => {
    const steady = { ok: true, seconds: 80 };
    expect(of([...Array(3).fill({ ok: false, seconds: 20 }), ...Array(5).fill(steady)])).toBe(
      "rushing"
    );
  });
});
