// Made-up questions for /dev/exam-panes and the pane rule's tests, written for this page and not
// from the bank (the repository is public): one of each way a question is laid out across the
// quiz's two panes (pane-plan.ts).
import { FIGURE_SPEC_VERSION, type FigureSpec } from "@/lib/figures/engine/spec";
import { curve } from "@/lib/generator/math/core/figures";
import type { StudentQuizQuestion } from "@/types/quiz";

export const PANE_QUESTION_KEYS = [
  "rw",
  "rw-blank",
  "math-plain",
  "math-note",
  "math-figure",
  "math-equation",
  "math-inline",
  "math-fraction",
  "math-fraction-choices",
] as const;
export type PaneQuestionKey = (typeof PANE_QUESTION_KEYS)[number];

function question(
  id: string,
  subject: "math" | "reading",
  text: string,
  choices: string[],
  extra: Partial<StudentQuizQuestion> = {}
): StudentQuizQuestion {
  return {
    id,
    node_id: null,
    question_text: text,
    question_type: "multiple_choice",
    difficulty: "intermediate",
    difficulty_level: 3,
    answer_format: choices.length ? "multiple_choice" : "numeric_entry",
    hint: null,
    image_url: null,
    image_alt: null,
    subject,
    topic_cluster: "Exam panes",
    display_order: 0,
    passage_intro: null,
    passage: null,
    passage_a: null,
    passage_b: null,
    figure_kind: null,
    figure_table_data: null,
    figure_chart_data: null,
    figure_geometry_data: null,
    answer_choices: choices.map((choice_text, i) => ({
      id: `${id}-${"ABCD"[i]}`,
      question_id: id,
      letter: "ABCD"[i] as "A" | "B" | "C" | "D",
      choice_text,
      choice_table_data: null,
    })),
    ...extra,
  };
}

const frame = { x: [-2, 6] as [number, number], y: [-4, 6] as [number, number], step: 1 };
const curveFigure: FigureSpec = {
  version: FIGURE_SPEC_VERSION,
  type: "plane",
  frame: { ...frame, xLabel: "x", yLabel: "y" },
  parts: [
    curve("g", "y=(x-2)^2-3", (x) => (x - 2) ** 2 - 3, frame),
    { kind: "point", id: "V", x: 2, y: -3, on: ["g"] },
  ],
  labels: [{ text: "(2, −3)", on: "V" }],
  marks: [],
};

export const PANE_QUESTIONS: Record<PaneQuestionKey, StudentQuizQuestion> = {
  // A completion question stored as one field, the passage and the question on one line break
  // apart, the passage ending in a blank: the case that fell through on 2026-12-09.
  rw: question(
    "panes-rw",
    "reading",
    "Many stories about lost cities blame the people who lived there for their own ruin. Studies of one river town tell a different story. Its farmers, an old theory says, cut down the hillside orchards and starved. Seeds found in the town's hearths show, however, that the farmers turned to river reeds and wild grain when the orchards thinned. Since floods and a long drought also struck the valley in the same decades, it seems unlikely that ______\nWhich choice most logically completes the text?",
    [
      "the farmers alone caused the town to be abandoned.",
      "the orchards ever grew on the hillsides.",
      "floods were common in the valley.",
      "river reeds were used for food.",
    ]
  ),
  // A blank in the middle of the passage, the question after a blank line.
  "rw-blank": question(
    "panes-rw-blank",
    "reading",
    "The lighthouse keeper logged every passing ship, and her ______ records later helped historians map the harbor's trade.\n\nWhich choice completes the text with the most logical and precise word or phrase?",
    ["careless", "meticulous", "brief", "secret"]
  ),
  // No figure: one pane, setup then question.
  "math-plain": question(
    "panes-math-plain",
    "math",
    "A garden center sells small pots for 4 dollars each and large pots for 9 dollars each. On Saturday it sold 30 pots in all and took in 195 dollars from pots. Every pot sold was either small or large. How many large pots did it sell?",
    ["9", "15", "21", "30"]
  ),
  // No figure, with a units note after the question.
  "math-note": question(
    "panes-math-note",
    "math",
    "A cyclist rides 12 laps of a track that is 1.5 kilometers around. How many miles does the cyclist ride, to the nearest tenth of a mile? (Use 1 mile = 1.6 kilometers.)",
    []
  ),
  // A figure: two panes, the setup and the graph left, the question right.
  "math-figure": question(
    "panes-math-figure",
    "math",
    "The graph of $y = g(x)$ is shown, where $g$ is a quadratic function. For what value of $x$ does $g(x)$ reach its minimum?",
    ["−3", "0", "2", "4"],
    { figure_spec: curveFigure }
  ),
  // An equation on a line of its own, stored as math spans with plain text between them, as much
  // of the bank is: drawn centered as one piece, copied to the calculator whole (math-pieces.ts).
  "math-equation": question(
    "panes-math-equation",
    "math",
    "\\(h(t)\\) = −4.9\\(t^2\\) + 18\\(t\\) + 2\nA ball is thrown upward from a balcony. The function h gives the ball's height, in meters, t seconds after it is thrown. What is the height of the balcony, in meters?",
    ["2", "4.9", "18", "20"]
  ),
  // An equation inside a sentence, stored in pieces: it stays in the sentence, one piece.
  "math-inline": question(
    "panes-math-inline",
    "math",
    "A kite store sells each kite for 14 dollars. The equation \\(y\\) = 14\\(x\\) + 6 gives the total cost y, in dollars, of x kites and one spool of string. What is the cost of the spool of string, in dollars?",
    ["6", "14", "20", "84"]
  ),
  // Division stored with a slash, drawn stacked (math-fractions.ts). Numeric entry.
  "math-fraction": question(
    "panes-math-fraction",
    "math",
    "If \\((2-w)/5 - 31 = 4(2-w)/11\\), what is the value of \\(4 - 2w\\)?",
    []
  ),
  // A tall fraction inside a sentence of several lines, and fractions in the choices.
  "math-fraction-choices": question(
    "panes-math-fraction-choices",
    "math",
    "A tank drains so that the fraction of water left after t hours is \\((3t + 1)^{2}/((t^{2} + 2)(t + 5))\\) of what it held at the start, for t between 0 and 4. About 2/3 of the tank was full when the drain opened. Which expression is equivalent to \\((m+4)/(m-2) - 6/(m-2)\\), where \\(m > 2\\)?",
    ["\\((m-2)/(m-2)\\)", "\\((m+2)/(m-2)\\)", "\\((m-2)^{2}/(m+4)\\)", "\\(1/2\\)"]
  ),
};
