import { describe, expect, it } from "vitest";
import { mistakesOf, placeWords, REST_MAX, SKILL_MAX, type StepQuestion } from "./steps";

const DOMAIN: Record<string, string> = {
  Lines: "Algebra",
  Slopes: "Algebra",
  Verbs: "Conventions",
};
const q = (id: string, skill: string, right = false, day = 5): StepQuestion => ({
  id,
  questionId: `q-${id}`,
  skill,
  domain: DOMAIN[skill],
  right,
  day,
});
const plan = (skill: string, covered = false) => ({ skill, why: "x", covered });
const flag = (question: string) => ({
  id: `f-${question}`,
  questionId: `q-${question}`,
  studentId: "s",
  note: "Why not C?",
  at: "2026-12-01T00:00:00Z",
});
const shape = (groups: ReturnType<typeof mistakesOf>) =>
  groups.map((g) => [g.title, g.questions.map((x) => x.id)]);

describe("a student's mistakes", () => {
  it("are grouped by domain, the first planned skill's first, each skill's together", () => {
    const groups = mistakesOf({
      asked: [
        q("1", "Lines"),
        q("2", "Verbs"),
        q("3", "Slopes"),
        q("4", "Lines"),
        q("5", "Lines", true),
      ],
      plan: [plan("Verbs"), plan("Lines", true)],
      flags: [],
      queue: ["3"],
    });
    expect(shape(groups)).toEqual([
      ["Conventions", ["2"]],
      ["Algebra", ["1", "4", "3"]],
    ]);
  });

  it("start with what was flagged, right or wrong, never asked twice, a gone question kept", () => {
    const groups = mistakesOf({
      asked: [q("1", "Lines"), q("2", "Lines")],
      plan: [],
      flags: [
        { flag: flag("1"), q: { ...q("1", "Lines", true), id: "flag 1" } },
        { flag: flag("gone"), q: null },
      ],
      queue: ["1", "2"],
    });
    expect(shape(groups)).toEqual([
      ["Flagged", ["flag 1"]],
      ["Algebra", ["2"]],
    ]);
    expect(groups[0].flags.map((f) => f.question)).toEqual(["flag 1", null]);
  });

  it("are never too many", () => {
    const asked = Array.from({ length: 40 }, (_, i) => q(`${i}`, i < 12 ? "Lines" : "Verbs"));
    const groups = mistakesOf({
      asked,
      plan: [plan("Lines")],
      flags: [],
      queue: asked.map((x) => x.id),
    });
    const ids = groups.flatMap((g) => g.questions.map((x) => x.id));
    expect(ids).toHaveLength(SKILL_MAX + REST_MAX);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("where one was missed", () => {
  it("is its place in the set, or its module and place on an exam", () => {
    expect(placeWords({ number: 4 })).toBe("question 4");
    expect(placeWords({ number: 49, place: { module: 2, number: 22 } })).toBe(
      "module 2, question 22"
    );
  });
});
