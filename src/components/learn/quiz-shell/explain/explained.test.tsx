// @vitest-environment jsdom
// What the question shows while the calculator types by itself and the student reads why an answer is wrong.
import { act, renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import type { StudentQuizReview } from "@/types/quiz";
import type { ExplainedQuestion } from "@/lib/explanations/from-text";
import { useExplainedQuestion } from "./explained";

const q = {
  subject: "math",
  answer_format: "multiple_choice",
  question_text: "What is the value of x in 2x = 6?",
  answer_choices: ["3", "4", "-3", "8"].map((choice_text, i) => ({
    letter: "ABCD"[i],
    choice_text,
  })),
} as unknown as ExplainedQuestion;
const review = {
  correct_answer: "A",
  numeric_tolerance: null,
  explanation_text: "",
  explanation_per_choice: null,
  desmos_strategy: null,
  isCorrect: false,
  studentAnswer: "C",
  explanation_parts: {
    v: 2,
    parts: {
      given: { in: "text", words: "2x = 6" },
      asked: { in: "text", words: "value of x" },
      sign: { in: "C", words: "-3" },
    },
    wrong: [
      { answer: "B", say: "Choice B is one more.", tint: { asked: 2 } },
      { answer: "C", say: "Choice C has the wrong sign.", tint: { asked: 2, sign: "bad" } },
    ],
    steps: [{ say: "Divide by 2.", tint: { given: 1 } }],
    calculator: [{ line: "2x=6", why: "Type the equation.", tint: { given: 1 } }],
  },
} as unknown as StudentQuizReview;
const open = () => renderHook(() => useExplainedQuestion("q", q, review)).result;

it("keeps the fault of the student's answer red while the calculator types", () => {
  const e = open();
  expect(e.current!.now.tint).toEqual({ asked: 2, sign: "bad" });
  act(() => e.current!.setLine(1));
  expect(e.current!.now.tint).toEqual({ given: 1, sign: "bad" });
});

it("leaves the lights to a reason the student opened, until they ask for the next line", () => {
  const e = open();
  act(() => e.current!.explain("B"));
  act(() => e.current!.setLine(1));
  expect(e.current!.now.tint).toEqual({ asked: 2 });
  act(() => e.current!.follow());
  expect(e.current!.now.tint).toEqual({ given: 1 });
});
