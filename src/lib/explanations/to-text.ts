/*
 * An explanation in parts written out as the bank's plain text (scripts/bank/prompts/
 * explanation-style.md). Every question keeps its plain text too (quiz_questions.explanation_text):
 * the ask bar reads it, a search finds it, and a screen that does not know the parts still shows it.
 */
import type { StudentQuizQuestion } from "@/types/quiz";
import { oneQuoteMark } from "@/lib/quiz/explanation-layout";
import type { StructuredExplanation } from "./schema";

const ended = (s: string) => (/[.!?…”"’)]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);
const named = (choice: string, math: boolean) => {
  const t = choice.trim();
  if (math) return /\\\(|\$/.test(t) || !/[\\^=]/.test(t) ? t : `\\(${t}\\)`;
  // a choice that is itself a quotation keeps its own marks: never two at an end
  return oneQuoteMark(`“${t.length > 60 ? `${t.slice(0, 60).replace(/\s+\S*$/, "")}…` : t}”`);
};

export function explanationText(
  e: StructuredExplanation,
  question: Pick<StudentQuizQuestion, "subject" | "answer_format"> & {
    answer_choices: { letter: string; choice_text: string }[];
  },
  correctAnswer: string
): string {
  const math = question.subject === "math";
  const choice = (l: string) => question.answer_choices.find((c) => c.letter === l)?.choice_text;
  const right =
    question.answer_format === "multiple_choice" ? choice(correctAnswer) : correctAnswer;
  const wrong = question.answer_choices
    .filter((c) => c.letter !== correctAnswer)
    .flatMap((c) => {
      const why = e.wrong[c.letter as keyof typeof e.wrong];
      return why ? [`• ${named(c.choice_text, math)}: ${ended(why)}`] : [];
    });
  return [
    e.rule ? `Rule: ${ended(e.rule)}` : null,
    ended(e.short),
    e.steps
      .map((s, i) => {
        const work = s.math ? ` \\(${s.math}\\)` : "";
        return `${i + 1}. ${ended(s.title)} ${ended(s.text)}${work}`;
      })
      .join("\n"),
    right ? ended(`The answer is ${named(right, math)}`) : null,
    wrong.length ? `Why the others are wrong:\n${wrong.join("\n")}` : null,
    e.tip ? `Tip: ${ended(e.tip)}` : null,
  ]
    .filter(Boolean)
    .join("\n\n");
}
