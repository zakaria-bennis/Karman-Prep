import { expect, it } from "vitest";
import { guideFor } from "@/lib/explanations/guide";
import { SKILLS72 } from "@/lib/skills/ids72";
import { strategyQuizFor } from "@/lib/lessons";

it("keeps bold in a strategy quiz's explanation and nowhere else", async () => {
  const quiz = await strategyQuizFor("m-solving-linear-equations");
  expect(quiz.length).toBeGreaterThan(0);
  expect(JSON.stringify(quiz.map((q) => [q.text, q.passage, q.choices]))).not.toContain("**");
  expect(quiz.some((q) => q.why.includes("**Skipped term**"))).toBe(true);
});

it("shows every explanation with bold as it is written, where the bold is drawn", async () => {
  for (const { id } of SKILLS72)
    for (const q of await strategyQuizFor(id)) {
      if (!q.why.includes("**")) continue;
      const question = {
        subject: q.subject,
        answer_format: "multiple_choice",
        question_text: q.text,
        passage: q.passage ?? null,
        answer_choices: q.choices.map((choice_text, i) => ({ letter: "ABCD"[i], choice_text })),
      } as unknown as Parameters<typeof guideFor>[0];
      const review = { correct_answer: "ABCD"[q.right], explanation_text: q.why };
      expect(guideFor(question, review as Parameters<typeof guideFor>[1]), id).toBeNull();
    }
});
