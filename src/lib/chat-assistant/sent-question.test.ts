// A question sent to the tutor after hours: the assistant is told its answer only once the student may read it.
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => ({}) }));
import { briefOfSent } from "./sent-question";

const Q = "33333333-3333-4333-8333-333333333333";
const snap = {
  student: {
    id: Q,
    question_text: "What is the final price?",
    answer_choices: ["$38", "$40"].map((t, i) => ({ letter: "AB"[i], choice_text: t })),
  },
  answer: { correctAnswer: "B", numericTolerance: null },
  review: { explanation_text: "Take 20 percent off.", explanation_per_choice: null },
};
const answer = { student_answer: "A", is_correct: false, answered_at: "2026-12-20T10:00:00Z" };
const run = (grading: string, completed_at: string | null) => ({
  ...answer,
  quiz_runs: { completed_at, form: { grading }, snapshots: [snap] },
});
const set = { ...answer, catalog_practice_sessions: { snapshots: [snap] } };

const asked = vi.fn();
const db = (runs: unknown[], sets: unknown[] = [], error: unknown = null) =>
  ({
    from: (table: string) => {
      const q = {
        select: () => q,
        eq: (col: string, v: string) => (asked(table, col, v), q),
        order: () => q,
        limit: async () => ({ data: table === "quiz_run_responses" ? runs : sets, error }),
      };
      return q;
    },
  }) as never;
beforeEach(() => {
  asked.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("the checked answer", () => {
  it("is told for a question of their own, graded as it went, in a finished test or in a set", async () => {
    for (const d of [db([run("instant", null)]), db([run("end", "2026-12-20")]), db([], [set])]) {
      const brief = await briefOfSent("clerk-maya", Q, d);
      expect(brief).toContain("Correct answer: B");
      expect(brief).toContain("The student answered A, which is wrong.");
      expect(brief).toContain("Take 20 percent off.");
    }
    expect(asked).toHaveBeenCalledWith("quiz_run_responses", "quiz_runs.student_id", "clerk-maya");
    expect(asked).toHaveBeenCalledWith(
      "catalog_practice_responses",
      "catalog_practice_sessions.student_id",
      "clerk-maya"
    );
  });
  it("is never told while a test with it is open, even if they met it before", async () => {
    expect(await briefOfSent("s", Q, db([run("end", null)]))).toBeNull();
    expect(
      await briefOfSent("s", Q, db([run("end", null), run("instant", null)], [set]))
    ).toBeNull();
  });
  it("is not told for a question they have not answered, or when it cannot be read", async () => {
    expect(await briefOfSent("s", Q, db([]))).toBeNull();
    expect(
      await briefOfSent("s", Q, db([run("instant", null)], [], { message: "down" }))
    ).toBeNull();
  });
});
