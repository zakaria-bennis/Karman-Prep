// Three made-up questions (written for this page, not from the bank), each with an explanation
// that carries its own figure: a table, a graph and a geometry figure. The figures are in the
// question figure's own format (a FigureSpec), which is what quiz_questions.explanation_figure
// holds.
import { FIGURE_SPEC_VERSION, type FigureSpec } from "@/lib/figures/engine/spec";
import { curve } from "@/lib/generator/math/core/figures";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";

export const SAMPLE_KEYS = ["table", "graph", "geometry"] as const;
export type SampleKey = (typeof SAMPLE_KEYS)[number];

export type ExplanationSample = {
  title: string;
  question: StudentQuizQuestion;
  /** The right answer's letter, and the wrong one the made-up student picked. */
  correct: "A" | "B" | "C" | "D";
  picked: "A" | "B" | "C" | "D";
  explanation: string;
  figure: FigureSpec;
};

const base: Pick<FigureSpec, "version" | "labels" | "marks"> = {
  version: FIGURE_SPEC_VERSION,
  labels: [],
  marks: [],
};

function question(id: string, text: string, choices: string[]): StudentQuizQuestion {
  return {
    id,
    node_id: null,
    question_text: text,
    question_type: "multiple_choice",
    difficulty: "intermediate",
    difficulty_level: 3,
    answer_format: "multiple_choice",
    hint: null,
    image_url: null,
    image_alt: null,
    subject: "math",
    topic_cluster: "Explanation figures",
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
  };
}

const lines = (...parts: string[]) => parts.join("\n");

const table: ExplanationSample = {
  title: "Table",
  question: question(
    "sample-explanation-table",
    "The function $f$ is defined by $f(x) = x^2 - 3$. What is the value of $f(4)$?",
    ["5", "13", "16", "19"]
  ),
  correct: "B",
  picked: "C",
  explanation: lines(
    "What it asks: the value of the function when x is 4.",
    "",
    "1. Put 4 in place of x: f(4) = 4^2 − 3.",
    "2. Square first: 4^2 = 16.",
    "3. Then subtract 3: 16 − 3 = 13.",
    "",
    "The answer is 13.",
    "",
    "Check: the table follows the same rule for 2 and 3, and the last row ends at 13.",
    "",
    "Why the others are wrong:",
    "• 5: this doubles 4 instead of squaring it, which gives 8 − 3.",
    "• 16: this squares 4 and stops before subtracting 3.",
    "• 19: this adds 3 instead of subtracting it.",
    "",
    "Tip: Square before you add or subtract."
  ),
  figure: {
    ...base,
    type: "table",
    parts: [
      {
        kind: "table",
        id: "t",
        header: ["$x$", "$x^2$", "$f(x) = x^2 - 3$"],
        rows: [
          ["2", "4", "1"],
          ["3", "9", "6"],
          ["4", "16", "13"],
        ],
      },
    ],
  },
};

const frame = { x: [-4, 4] as [number, number], y: [-5, 5] as [number, number], step: 1 };
const graph: ExplanationSample = {
  title: "Graph",
  question: question(
    "sample-explanation-graph",
    "In the $xy$-plane, the graph of $y = x^2 - 4$ crosses the $x$-axis at two points. What is the distance between those two points?",
    ["2", "4", "8", "16"]
  ),
  correct: "B",
  picked: "A",
  explanation: lines(
    "What it asks: how far apart the two x-intercepts are.",
    "",
    "1. A graph crosses the x-axis where y is 0, so solve x^2 − 4 = 0.",
    "2. Add 4 to both sides: x^2 = 4.",
    "3. Two numbers square to 4: x = 2 and x = −2.",
    "4. From −2 to 2 is 4 units.",
    "",
    "The answer is 4.",
    "",
    "Why the others are wrong:",
    "• 2: this is one intercept, not the distance between the two.",
    "• 8: this doubles the 4 in the equation instead of solving it.",
    "• 16: this squares 4 instead of taking its square root.",
    "",
    "Tip: A distance on the x-axis is the larger x minus the smaller x."
  ),
  figure: {
    ...base,
    type: "plane",
    frame: { ...frame, xLabel: "x", yLabel: "y" },
    parts: [
      curve("f", "y=x^2-4", (x) => x * x - 4, frame),
      { kind: "point", id: "L", x: -2, y: 0, on: ["f"] },
      { kind: "point", id: "R", x: 2, y: 0, on: ["f"] },
      // the equation, in the clear space under the x-axis, where it fits on a phone too
      { kind: "text", id: "name", x: 2.6, y: -3.5 },
    ],
    labels: [
      // a caret in a figure's words is shown raised (lib/figures/figure-powers.ts)
      { text: "y = x^2 − 4", on: "name" },
      { text: "(−2, 0)", on: "L" },
      { text: "(2, 0)", on: "R" },
    ],
  },
};

const geometry: ExplanationSample = {
  title: "Geometry",
  question: question(
    "sample-explanation-geometry",
    "A ladder leans against a wall. Its foot is 6 feet from the wall, and its top touches the wall 8 feet above the ground. The wall meets the ground at a right angle. How long is the ladder, in feet?",
    ["7", "10", "14", "100"]
  ),
  correct: "B",
  picked: "C",
  explanation: lines(
    "What it asks: the longest side of a right triangle whose two shorter sides are 6 and 8.",
    "",
    "1. The wall, the ground and the ladder make a right triangle. The ladder is the side across from the right angle.",
    "2. Use the Pythagorean theorem: c^2 = 6^2 + 8^2.",
    "3. Add the squares: 36 + 64 = 100.",
    "4. Take the square root: c = 10.",
    "",
    "The answer is 10.",
    "",
    "Why the others are wrong:",
    "• 7: this averages 6 and 8.",
    "• 14: this adds 6 and 8 without squaring them.",
    "• 100: this is c^2, before the square root.",
    "",
    "Tip: 6, 8, 10 is the 3, 4, 5 triangle doubled."
  ),
  figure: {
    ...base,
    type: "geometry2d",
    // traced in y-down units: the wall on the left, the ground along the bottom
    parts: [
      { kind: "point", id: "W", x: 0, y: 160 },
      { kind: "point", id: "F", x: 120, y: 160 },
      { kind: "point", id: "T", x: 0, y: 0 },
      { kind: "polygon", id: "tri", points: ["T", "W", "F"] },
      { kind: "segment", id: "ground", from: "W", to: "F" },
      { kind: "segment", id: "wall", from: "W", to: "T" },
      { kind: "segment", id: "ladder", from: "F", to: "T" },
      { kind: "angle", id: "corner", vertex: "W", from: "F", to: "T" },
    ],
    labels: [
      { text: "6 ft", on: "ground" },
      { text: "8 ft", on: "wall" },
      { text: "c", on: "ladder" },
    ],
    marks: [{ kind: "right_angle", on: ["corner"] }],
  },
};

export const SAMPLES: Record<SampleKey, ExplanationSample> = { table, graph, geometry };

/** The review a student gets after missing the sample; `withFigure` false leaves the figure out. */
export function reviewOf(sample: ExplanationSample, withFigure: boolean): StudentQuizReview {
  return {
    correct_answer: sample.correct,
    numeric_tolerance: null,
    explanation_text: sample.explanation,
    explanation_per_choice: null,
    desmos_strategy: null,
    ...(withFigure ? { explanation_figure: sample.figure } : {}),
    isCorrect: false,
    studentAnswer: sample.picked,
  };
}
