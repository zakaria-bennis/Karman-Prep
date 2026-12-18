// One or two panes of glass for a question (founder, 2026-11-26: "consistency across the same
// device"). On a computer or a tablet held sideways every Reading and Writing question shows its passage on the
// left and its question and answers on the right. A Math question splits only when it has a
// figure (an image, graph, table or drawn figure): the figure left, the question's words whole
// with the answers right (founder, 2026-12-17: the words are one block, as on the real test,
// never cut into setup and question). A Math question with no figure is one pane.
// A phone, and a tablet held upright, show one pane (a stored passage still sits above the
// question there, as before).
import { drawnFigure } from "@/lib/figures/question-figure";
import { readingPart } from "@/lib/quiz/stem-layout";
import type { StudentQuizQuestion } from "@/types/quiz";
import { hasPassage } from "./PassageBlock";
import type { QuizLayout } from "./use-quiz-layout";

export type PanePlan =
  /** One pane: the figure, if any, sits with the question. */
  | { kind: "single" }
  /** The stored passage fields on the left (with a reading figure); the whole stem on the right. */
  | { kind: "passage" }
  /** The left pane holds the figure and, for a reading question, its passage text ("text"); the
   *  right shows the rest. A math question's words are never moved (text is false). */
  | { kind: "lead"; figure: boolean; text: boolean };

export function panePlan(q: StudentQuizQuestion, layout: QuizLayout): PanePlan {
  if (hasPassage(q)) return { kind: "passage" };
  // Side by side only: stacked on a tablet held upright, the halves left the figure floating and cut
  // the answers off, so there the question stays in one pane as before.
  if (layout !== "wide") return { kind: "single" };
  const figure = drawnFigure(q) !== null;
  if (q.subject === "math")
    return figure ? { kind: "lead", figure: true, text: false } : { kind: "single" };
  const text = readingPart(q.question_text, "lead").length > 0;
  return text || figure ? { kind: "lead", figure, text } : { kind: "single" };
}
