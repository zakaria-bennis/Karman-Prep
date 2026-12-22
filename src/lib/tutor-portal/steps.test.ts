import { describe, expect, it } from "vitest";
import { firstWords, REST_MAX, SKILL_MAX, stepsOf, type StepQuestion } from "./steps";

const q = (id: string, skill: string, right = false, day = 5): StepQuestion => ({
  id,
  questionId: `q-${id}`,
  skill,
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

describe("a session's steps", () => {
  it("puts the plan first, in the tutor's order, each with the misses on that skill", () => {
    const steps = stepsOf({
      asked: [q("1", "Lines"), q("2", "Verbs"), q("3", "Lines", true), q("4", "Lines")],
      plan: [plan("Verbs"), plan("Lines", true)],
      flags: [],
      queue: [],
    });
    expect(steps.map((s) => [s.title, s.covered, s.questions.map((x) => x.id)])).toEqual([
      ["Verbs", false, ["2"]],
      ["Lines", true, ["1", "4"]],
    ]);
  });

  it("then what was flagged, right or wrong, keeping a flag whose question is gone", () => {
    const steps = stepsOf({
      asked: [q("1", "Lines"), q("2", "Lines")],
      plan: [],
      flags: [
        { flag: flag("1"), q: { ...q("1", "Lines", true), id: "flag 1" } },
        { flag: flag("gone"), q: null },
      ],
      queue: ["1", "2"],
    });
    expect(steps.map((x) => x.questions.map((y) => y.id))).toEqual([["flag 1"], ["2"]]);
    expect(steps[0].flags.map((f) => f.question)).toEqual(["flag 1", null]);
  });

  it("then the rest of the misses, none of them twice, and never too many", () => {
    const asked = Array.from({ length: 30 }, (_, i) => q(`${i}`, i < 12 ? "Lines" : "Verbs"));
    const steps = stepsOf({
      asked,
      plan: [plan("Lines")],
      flags: [],
      queue: asked.map((x) => x.id),
    });
    expect(steps[0].questions).toHaveLength(SKILL_MAX);
    expect(steps[1].title).toBe("Other misses");
    expect(steps[1].questions).toHaveLength(REST_MAX);
    const ids = steps.flatMap((s) => s.questions.map((x) => x.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("firstWords", () => {
  it("reads math plainly and cuts at a word", () => {
    expect(firstWords("If \\(3x + 4 = 13\\), what is \\(x\\)?")).toBe("If 3x + 4 = 13, what is x?");
    expect(firstWords("If \\(f(x) = -2x^2\\)")).toBe("If f(x) = −2x²");
    expect(firstWords("What is $\\frac{1}{2}$ of 9?")).toBe("What is 1/2 of 9?");
    const long = firstWords(
      "Which choice completes the text so that it conforms to the conventions of Standard English?"
    );
    expect(long.endsWith("…")).toBe(true);
    expect(long.length).toBeLessThan(66);
  });
});
