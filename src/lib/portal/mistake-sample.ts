/*
 * A past question as the Mistake Log keeps it: its words, choices and key, the explanation, and its
 * figure when it has one. Made on the server (mistakes.ts) for a real student, and by the dev pages.
 */
import type { CatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import { tidyMathText as tidyMath } from "@/lib/quiz/tidy-math";
import type { Sample } from "@/app/dashboard/student/_portal/mistakeLogData";
import { drawnFigure, type QuestionFigure } from "@/lib/figures/question-figure";

/** Only the fields that hold something: hundreds of questions go to the page at once. */
const filled = <T extends object>(fields: T): Partial<T> =>
  Object.fromEntries(
    Object.entries(fields).filter(([, v]) => v != null && !(typeof v === "string" && !v.trim()))
  ) as Partial<T>;

export function sampleOf(snap: CatalogDeliverySnapshot, given: string): Sample {
  const { student: q, review } = snap;
  const above = filled({
    passage_intro: tidyMath(q.passage_intro ?? ""),
    passage_a: tidyMath(q.passage_a ?? ""),
    passage_b: tidyMath(q.passage_b ?? ""),
    passage: tidyMath(q.passage ?? ""),
  });
  const more = filled({
    explanation_per_choice: review.explanation_per_choice,
    explanation_parts: review.explanation_parts,
    desmos_strategy: review.desmos_strategy,
  });
  const choices = [...(q.answer_choices ?? [])].sort((a, b) => a.letter.localeCompare(b.letter));
  const correct = snap.answer.correctAnswer;
  const asked = {
    prompt: tidyMath(q.question_text),
    ...(Object.keys(above).length ? { above } : {}),
    why: tidyMath(review.explanation_text ?? ""),
    ...(Object.keys(more).length ? { more } : {}),
    ...figureOf(q, choices),
    ...(review.explanation_figure != null ? { whyFigure: review.explanation_figure } : {}),
  };
  if (choices.length === 0) return { ...asked, choices: [], answer: -1, typed: { given, correct } };
  return {
    ...asked,
    choices: choices.map((c) => tidyMath(c.choice_text)),
    answer: choices.findIndex((c) => c.letter === correct),
  };
}

/** The question's figure fields, only when it has a figure or figure or table choices to draw. */
function figureOf(
  q: CatalogDeliverySnapshot["student"],
  choices: CatalogDeliverySnapshot["student"]["answer_choices"]
): { figure?: QuestionFigure } {
  const drawnChoices = choices.some((c) => c.choice_table_data || c.choice_figure_spec != null);
  if (!drawnChoices && !drawnFigure(q)) return {};
  return {
    figure: {
      id: q.id,
      subject: q.subject,
      image_url: q.image_url,
      image_alt: q.image_alt,
      figure_kind: q.figure_kind,
      figure_table_data: q.figure_table_data,
      figure_chart_data: q.figure_chart_data,
      figure_geometry_data: q.figure_geometry_data,
      figure_svg: q.figure_svg,
      figure_spec: q.figure_spec,
      answer_choices: choices.map((c) => ({
        letter: c.letter,
        choice_text: c.choice_text,
        choice_table_data: c.choice_table_data,
        choice_figure_spec: c.choice_figure_spec,
      })),
    },
  };
}
