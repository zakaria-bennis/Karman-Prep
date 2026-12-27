// The founder reads a doubted answer beside the question as that student had it.
import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ row: null as unknown, bank: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("./db", () => ({
  adb: () => ({
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: m.row, error: null }) }) }),
    }),
  }),
}));
vi.mock("./as-student", () => ({ loadAsStudent: async () => m.bank }));
vi.mock("@/lib/remix/store", () => ({ remixStore: () => ({ read: async () => null }) }));
import { shuffleQuestion } from "@/lib/quiz/shuffle";
import type { StudentQuizQuestion } from "@/types/quiz";
import { doubtShown } from "./doubt-shown";

const question = {
  id: "q1",
  answer_format: "multiple_choice",
  answer_choices: ["one", "two", "three", "four"].map((choice_text, i) => ({
    letter: "ABCD"[i],
    choice_text,
  })),
} as unknown as StudentQuizQuestion;
beforeEach(() => {
  m.row = { question_id: "q1", remix_id: null, seed: null };
  m.bank = { question, review: { correct_answer: "B", studentAnswer: "B" } };
});

describe("the question behind a doubted answer", () => {
  it("has its choices in the order that student had, with the right one still right", async () => {
    // a seed that moves the right answer
    const seed = Array.from({ length: 50 }, (_, i) => `run-${i}`).find(
      (s) => shuffleQuestion(question, s).map!.display.B !== "B"
    )!;
    m.row = { question_id: "q1", remix_id: null, seed };
    const { shown, map } = (await doubtShown("r1"))!;
    expect(shown.question.answer_choices).toEqual(
      shuffleQuestion(question, seed).question.answer_choices
    );
    const key = shown.review.correct_answer;
    expect(key).toBe(map!.display.B);
    expect(shown.question.answer_choices.find((c) => c.letter === key)?.choice_text).toBe("two");
  });
  it("is in the bank's order when they had that, and null when it is gone", async () => {
    expect((await doubtShown("r1"))?.shown.question).toBe(question);
    m.bank = null;
    expect(await doubtShown("r1")).toBeNull();
    m.row = { question_id: "q1", remix_id: "x", seed: null };
    expect(await doubtShown("r1")).toBeNull();
    m.row = null;
    expect(await doubtShown("r1")).toBeNull();
  });
});
