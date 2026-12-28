// The tutor reads a flagged question under the letters its student saw. Invented question and ids.
import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/bank/skills72-read", () => ({
  loadSkill72OfQuestions: async () => new Map([["q1", "A skill"]]),
}));

import { seedOf } from "@/lib/play/server/shuffle-seed";
import { choiceOrder } from "@/lib/quiz/shuffle";
import { catalogQuestion } from "../../../tests/fixtures/approved-catalog";
import { loadFlagged } from "./flagged";

const letters = ["A", "B", "C", "D"] as const;
const texts = ["3", "5", "7", "9"];
const question = {
  ...catalogQuestion("q1"),
  answer_choices: letters.map((letter, i) => ({
    id: letter,
    question_id: "q1",
    letter,
    choice_text: texts[i],
  })),
};
/** The flags, the bank and the answer, given in a run of this mode (null: one that is not shuffled). */
function db(play: string | null) {
  const tables: Record<string, object[]> = {
    flagged_questions: [{ id: "f1", question_id: "q1", flag_note: null, created_at: "2026-12-03" }],
    quiz_questions: [question],
    quiz_run_responses: [
      { question_id: "q1", student_answer: "C", is_correct: false, quiz_runs: { play } },
    ],
  };
  return {
    from: (table: string) => {
      const read: object = new Proxy(
        {},
        {
          get: (_, key) =>
            key === "then"
              ? (ok: (r: object) => unknown) => ok({ data: tables[table], error: null })
              : () => read,
        }
      );
      return read;
    },
  } as never;
}
// a student whose shuffle moves the answer they picked
const clerkId = Array.from({ length: 20 }, (_, i) => `student-${i}`).find(
  (id) => choiceOrder(seedOf(id), "q1", [...letters]).indexOf("C") !== 2
)!;

it("draws it in the student's own order, the pick and the key with it", async () => {
  const [{ question: q }] = await loadFlagged(db("set"), { clerkId, userId: "u" });
  const order = choiceOrder(seedOf(clerkId), "q1", [...letters]);
  expect(q!.sample.choices).toEqual(order.map((l) => texts[letters.indexOf(l as "A")]));
  expect(q!.sample.choices[q!.picked]).toBe("7");
  expect(q!.sample.choices[q!.sample.answer]).toBe("3");
});

it("keeps the question's order where the quiz did", async () => {
  const [{ question: q }] = await loadFlagged(db(null), { clerkId, userId: "u" });
  expect(q!.sample.choices).toEqual(texts);
  expect([q!.picked, q!.sample.answer]).toEqual([2, 0]);
});
