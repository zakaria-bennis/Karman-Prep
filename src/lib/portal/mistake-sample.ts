/*
 * A past question as the Mistake Log keeps it: its words, choices and key, the explanation, and its
 * figure when it has one. Made on the server (mistakes.ts) for a real student, and by the dev pages.
 */
import type { CatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import { reviewForDisplay, shuffleQuestion, toDisplay } from "@/lib/quiz/shuffle";
import { tidyMathText as tidyMath } from "@/lib/quiz/tidy-math";
import type { StudentQuizReview } from "@/types/quiz";
import type { Sample, Words } from "@/app/dashboard/student/_portal/mistakeLogData";
import { drawnFigure, type QuestionFigure } from "@/lib/figures/question-figure";

/** Only the fields that hold something: hundreds of questions go to the page at once. */
const filled = <T extends object>(fields: T): Partial<T> =>
  Object.fromEntries(
    Object.entries(fields).filter(([, v]) => v != null && !(typeof v === "string" && !v.trim()))
  ) as Partial<T>;

/** With the `seed` a quiz shuffled this student's choices by (src/lib/quiz/shuffle.ts), the choices stand in the
 *  order they saw and every letter follows. Without one (an exam, an older set) they keep the question's own. */
export function sampleOf(snap: CatalogDeliverySnapshot, given: string, seed?: string): Sample {
  const { question: q, map } = shuffleQuestion(snap.student, seed);
  const review = reviewForDisplay(snap.review as StudentQuizReview, map);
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
  const correct = toDisplay(map, snap.answer.correctAnswer);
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

/** A past question as it was asked, and which choice was given: -1 for a typed answer. */
export function wordsAsked(snap: CatalogDeliverySnapshot, given: string, seed?: string): Words {
  const sample = sampleOf(snap, given, seed);
  const chose = !sample.typed && sample.choices.length > 0;
  return { picked: chose ? letterIndex(snap, given, seed) : -1, sample };
}

/** Which of `sampleOf`'s choices was given, counted from 0; -1 when none was. */
export function letterIndex(snap: CatalogDeliverySnapshot, given: string, seed?: string): number {
  const { question, map } = shuffleQuestion(snap.student, seed);
  const letters: string[] = (question.answer_choices ?? []).map((c) => c.letter).sort();
  return letters.indexOf(toDisplay(map, given.trim().toUpperCase()));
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
