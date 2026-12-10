// Three made-up questions for /dev/glass-tints, written for this page and not from the bank (the
// repository is public, so pictures of the quiz show only these): a Math question with a graph in
// it, a Math question answered by typing, and a Reading and Writing question with a passage.
import { FIGURE_SPEC_VERSION, type FigureSpec } from "@/lib/figures/engine/spec";
import { curve } from "@/lib/generator/math/core/figures";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";

export const GLASS_QUESTION_KEYS = [
  "graph",
  "typed",
  "reading",
  "d1",
  "d2",
  "d3",
  "d4",
  "d5",
] as const;
export type GlassQuestionKey = (typeof GLASS_QUESTION_KEYS)[number];

export type GlassQuestion = {
  question: StudentQuizQuestion;
  /** The right answer (a letter, or the typed number) and a wrong one a student might give. */
  correct: string;
  wrong: string;
  explanation: string;
};

const lines = (...parts: string[]) => parts.join("\n");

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
    topic_cluster: "Glass tints",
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
const lineFigure: FigureSpec = {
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

const graph: GlassQuestion = {
  question: question(
    "glass-tints-graph",
    "math",
    "The graph of $y = g(x)$ is shown. For what value of $x$ does $g(x)$ reach its minimum?",
    ["−3", "0", "2", "4"],
    { figure_spec: lineFigure }
  ),
  correct: "C",
  wrong: "A",
  explanation: lines(
    "What it asks: where the lowest point of the curve is, read along the x-axis.",
    "",
    "1. The curve turns at its lowest point, the labeled point (2, −3).",
    "2. The x-coordinate of that point is 2.",
    "",
    "The answer is 2.",
    "",
    "Why the others are wrong:",
    "• −3: this is the lowest value of g(x), not the x where it happens.",
    "• 0: this is where the curve crosses the y-axis.",
    "• 4: this is to the right of the lowest point, where the curve is rising.",
    "",
    "Tip: A minimum has two parts: where it is (x) and how low it goes (y)."
  ),
};

const typed: GlassQuestion = {
  question: question(
    "glass-tints-typed",
    "math",
    "A bakery sells muffins for 3 dollars each and loaves of bread for 5 dollars each. On Monday it sold 40 items and took in 164 dollars. How many loaves of bread did it sell?",
    []
  ),
  correct: "22",
  wrong: "18",
  explanation: lines(
    "What it asks: the number of loaves, from the count of items and the money taken in.",
    "",
    "1. Let m be muffins and b be loaves: m + b = 40 and 3m + 5b = 164.",
    "2. From the first, m = 40 − b. Put it in the second: 3(40 − b) + 5b = 164.",
    "3. 120 + 2b = 164, so 2b = 44 and b = 22.",
    "",
    "The answer is 22.",
    "",
    "Tip: Check it: 18 muffins and 22 loaves make 40 items and 54 + 110 = 164 dollars."
  ),
};

const reading: GlassQuestion = {
  question: question(
    "glass-tints-reading",
    "reading",
    "Which choice best states the main idea of the text?",
    [
      "Lichens grow faster in cities than in forests.",
      "Lichens can show how clean the air in a place is.",
      "Lichens are a kind of moss that lives on rocks.",
      "Lichens were first studied by city planners.",
    ],
    {
      passage:
        "Lichens, which are partnerships between a fungus and an alga, take in water and minerals straight from the air. Because they have no roots to filter what they absorb, many kinds die off where the air carries soot or sulfur. Ecologists walking a city block can count which lichens grow on the trees and, from that count alone, give a fair estimate of how polluted the air there has been over the past few years.",
    }
  ),
  correct: "B",
  wrong: "A",
  explanation: lines(
    "What it asks: the one idea the whole text supports.",
    "",
    "1. The text says lichens take in what is in the air and die where the air is dirty.",
    "2. It ends by saying a count of lichens gives an estimate of pollution.",
    "",
    "The answer is that lichens can show how clean the air is.",
    "",
    "Why the others are wrong:",
    "• Faster in cities: the text says many die in dirty city air.",
    "• A kind of moss: the text calls them a fungus and an alga together.",
    "• City planners: the text names ecologists, not planners."
  ),
};

// TEMP-DIAG (to be reverted): stems to find which one stops the page
const DIAG_STEMS: Record<string, [string, "math" | "reading"]> = {
  d1: [
    "$$p(x) = x^3 + ax^2 + bx + c$$\nThe function $p$ is defined by the given equation, where $a$, $b$, and $c$ are integer constants. The zeros of the function are $-7$, $-4$, and $-3$. What is the value of $c$?",
    "math",
  ],
  d2: [
    "$$p(x) = x^3 + 2x^2 + 3x + 4$$\nThe function $p$ is defined by the given equation. What is the value of $p(1)$?",
    "math",
  ],
  d3: [
    "$$p(x) = x^3 + ax^2 + bx + c$$\nThe function $p$ is defined by the given equation, where $a$, $b$, and $c$ are integer constants. The zeros of the function are $-7$, $-4$, and $-3$. What is the value of $c$?",
    "reading",
  ],
  d4: ["$$f(x) = ax + b$$\nIn the given function, $a$ and $b$ are constants. What is $b$?", "math"],
  d5: ["The function $f$ is defined by $f(x) = 3x + 2$. What is the value of $f(4)$?", "math"],
};
const DIAG = Object.fromEntries(
  Object.entries(DIAG_STEMS).map(([k, [text, subject]]) => [
    k,
    {
      question: question(`glass-tints-${k}`, subject, text, ["$84$", "$61$", "$14$", "$-84$"]),
      correct: "A",
      wrong: "B",
      explanation: "TEMP",
    },
  ])
) as Record<"d1" | "d2" | "d3" | "d4" | "d5", GlassQuestion>;

export const GLASS_QUESTIONS: Record<GlassQuestionKey, GlassQuestion> = {
  graph,
  typed,
  reading,
  ...DIAG,
};

/** The review after answering: right, or the wrong answer a student might give. */
export function reviewFor(sample: GlassQuestion, right: boolean): StudentQuizReview {
  return {
    correct_answer: sample.correct,
    numeric_tolerance: null,
    explanation_text: sample.explanation,
    explanation_per_choice: null,
    desmos_strategy: null,
    isCorrect: right,
    studentAnswer: right ? sample.correct : sample.wrong,
  };
}
