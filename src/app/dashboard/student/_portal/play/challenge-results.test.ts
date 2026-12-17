import { describe, expect, it } from "vitest";
import { shuffleQuestion, toDisplay } from "@/lib/quiz/shuffle";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";
import { challengeResultViews } from "./challenge-results";

// an invented question: only its id and choice letters matter here
const question = {
  id: "00000000-0000-4000-8000-000000000001",
  answer_format: "multiple_choice",
  answer_choices: ["A", "B", "C", "D"].map((letter) => ({
    letter,
    choice_text: `Stand-in ${letter}`,
  })),
} as unknown as StudentQuizQuestion;

const seed = "0123456789abcdef";

const result = {
  subject: "math" as const,
  questionId: question.id,
  ok: false,
  answer: "B",
  seconds: 30,
  crowd: {
    players: 40,
    rightPercent: 50,
    averageSeconds: 35,
    picks: [
      { answer: "C", percent: 50, right: true },
      { answer: "B", percent: 30, right: false },
      { answer: "A", percent: 20, right: false },
    ],
  },
};

describe("the challenge ending's letters", () => {
  it("shows a question answered on an earlier visit in the letters the student saw", () => {
    const review = { correct_answer: "C", isCorrect: false } as StudentQuizReview;
    // the earlier question is passed in with its graded answer, as ChallengePlay now does
    const [view] = challengeResultViews([result], [question], { [question.id]: review }, seed);
    const map = shuffleQuestion(question, seed).map;
    const mine = view.crowd?.picks.find((p) => p.mine);
    const right = view.crowd?.picks.find((p) => p.right);
    expect(mine?.label).toBe(toDisplay(map, "B"));
    expect(right?.label).toBe(toDisplay(map, "C"));
    expect(right?.percent).toBe(50);
    // every choice is listed, in the order the student saw them
    expect(view.crowd?.picks.map((p) => p.label)).toEqual(["A", "B", "C", "D"]);
  });
});
