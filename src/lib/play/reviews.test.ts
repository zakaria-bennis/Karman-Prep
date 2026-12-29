import { describe, expect, it } from "vitest";
import {
  addDays,
  comesBack,
  dueSkills,
  nextReview,
  outcomesOf,
  REVIEW_GAPS,
  withReviews,
} from "./reviews";

const T = "2026-11-22";

describe("nextReview", () => {
  it("grows the gap 1, 3, 7, 14, 30 days, reviewed on time", () => {
    let s = nextReview(undefined, "s", true, T);
    expect(s).toEqual({ skillId: "s", step: 0, dueOn: addDays(T, 1) });
    const seen: number[] = [1];
    for (let i = 0; i < 5; i++) {
      const day = s.dueOn;
      s = nextReview(s, "s", true, day);
      seen.push(Math.round((Date.parse(s.dueOn) - Date.parse(day)) / 86_400_000));
    }
    expect(seen).toEqual([1, 3, 7, 14, 30, 30]);
    expect(REVIEW_GAPS).toEqual([1, 3, 7, 14, 30]);
  });

  it("names the days a missed skill comes back, as the home page's picture shows them", () => {
    let s = nextReview(undefined, "s", false, T);
    const days = [0, 1, 2].map(() => {
      const on = s.dueOn;
      s = nextReview(s, "s", true, on);
      return 1 + Math.round((Date.parse(on) - Date.parse(T)) / 86_400_000);
    });
    expect(days).toEqual([2, 5, 12]);
    expect(comesBack(3)).toEqual(days);
  });

  it("brings a miss back tomorrow, from any step", () => {
    const far = { skillId: "s", step: 4, dueOn: addDays(T, 20) };
    expect(nextReview(far, "s", false, T)).toEqual({ skillId: "s", step: 0, dueOn: addDays(T, 1) });
  });

  it("does not push a review out when the skill is practiced right before it is due", () => {
    const later = { skillId: "s", step: 2, dueOn: addDays(T, 4) };
    expect(nextReview(later, "s", true, T)).toBe(later);
  });
});

describe("outcomesOf and dueSkills", () => {
  it("counts a skill right only when every answer on it was", () => {
    const out = outcomesOf([
      { skillId: "a", ok: true },
      { skillId: "a", ok: false },
      { skillId: "b", ok: true },
      { skillId: "", ok: false },
    ]);
    expect([...out]).toEqual([
      ["a", false],
      ["b", true],
    ]);
  });

  it("takes the most overdue first, at most five", () => {
    const states = ["a", "b", "c", "d", "e", "f", "g"].map((skillId, i) => ({
      skillId,
      step: 0,
      dueOn: addDays(T, i - 5),
    }));
    expect(dueSkills(states, T)).toEqual(["a", "b", "c", "d", "e"]);
    expect(dueSkills(states, addDays(T, -5))).toEqual(["a"]);
  });
});

describe("withReviews", () => {
  const q = (questionId: string, section: string) => ({ questionId, section });
  it("puts each review in place of the last question of its own section", () => {
    const ten = [q("r1", "rw"), q("r2", "rw"), q("m1", "math"), q("m2", "math")];
    const out = withReviews(ten, [q("x", "math"), q("y", "rw")]);
    expect(out.map((p) => p.questionId)).toEqual(["r1", "y", "m1", "x"]);
  });

  it("takes the place of the question on its own skill, so no skill is asked twice", () => {
    const s = (questionId: string, section: string, skill: string) => ({
      questionId,
      section,
      skill,
    });
    const ten = [s("r1", "rw", "commas"), s("r2", "rw", "verbs"), s("m1", "math", "circles")];
    const out = withReviews(ten, [s("y", "rw", "commas")]);
    expect(out.map((p) => p.questionId)).toEqual(["y", "r2", "m1"]);
  });

  it("never takes the place of another review, nor adds one twice", () => {
    const ten = [q("r1", "rw"), q("m1", "math")];
    const out = withReviews(ten, [q("x", "math"), q("y", "math"), q("x", "math"), q("z", "math")]);
    expect(out.map((p) => p.questionId)).toEqual(["y", "x"]);
  });
});
