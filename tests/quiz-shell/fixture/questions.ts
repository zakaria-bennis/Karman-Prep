// Karman-original fixture questions (rule 45: never imported from College Board material).
import { FIGURE_SAMPLES } from "@/app/dev/glass-tints/figure-questions";
import { FIGURE_SPEC_VERSION } from "@/lib/figures/engine/spec";
import { curve } from "@/lib/generator/math/core/figures";
import type { StudentQuizQuestion, StudentQuizReview } from "../../../src/types/quiz";

type Seed = Partial<StudentQuizQuestion> & {
  id: string;
  question_text: string;
  choices?: string[];
  correct: string;
  explanation: string;
};

function make(seed: Seed): { q: StudentQuizQuestion; key: StudentQuizReview } {
  const { choices, correct, explanation, ...rest } = seed;
  const q: StudentQuizQuestion = {
    node_id: "fixture",
    question_type: "multiple_choice",
    difficulty: "intermediate",
    difficulty_level: 3,
    answer_format: choices ? "multiple_choice" : "numeric_entry",
    hint: null,
    image_url: null,
    image_alt: null,
    subject: "math",
    topic_cluster: "Linear equations",
    display_order: 0,
    passage_intro: null,
    passage: null,
    passage_a: null,
    passage_b: null,
    figure_kind: null,
    figure_table_data: null,
    figure_chart_data: null,
    figure_geometry_data: null,
    figure_svg: null,
    answer_choices: (choices ?? []).map((text, i) => ({
      id: `${seed.id}-${i}`,
      question_id: seed.id,
      letter: "ABCD"[i] as "A",
      choice_text: text,
      choice_table_data: null,
    })),
    ...rest,
  } as StudentQuizQuestion;
  return {
    q,
    key: {
      correct_answer: correct,
      numeric_tolerance: null,
      explanation_text: explanation,
      explanation_per_choice: null,
      desmos_strategy: null,
      isCorrect: false,
      studentAnswer: "",
    } as StudentQuizReview,
  };
}

const PASSAGE =
  "When the city of Tacoma replaced its sodium streetlights with LED fixtures, residents expected the night sky to brighten. Instead, an amateur astronomy club counting stars from a hilltop park recorded more visible stars in the two years after the change than in the two years before it. The club's members noted that the new fixtures aim their light downward, while the old ones scattered a large share of it sideways and up into the air above the city. Some members cautioned, however, that the clearer counts might also reflect drier weather during the later period, since haze and humidity can hide faint stars even when ground lighting stays the same.";

export const FIXTURE = [
  make({
    id: "rw",
    subject: "reading",
    topic_cluster: "Command of evidence",
    passage: PASSAGE,
    question_text:
      "Which choice best states the main caution that some club members raise about the star counts?",
    choices: [
      "The LED fixtures may be brighter than the sodium lights they replaced.",
      "A change in weather, not only the new lighting, may explain the higher counts.",
      "The hilltop park is too far from the city to measure its lighting.",
      "Counting stars by eye is less reliable than using a telescope.",
    ],
    correct: "B",
    explanation:
      "The last sentence says the clearer counts might also reflect drier weather, so lighting may not be the only cause.",
  }),
  make({
    id: "math",
    question_text: "If $3x + 7 = 22$, what is the value of $x$?",
    choices: ["$3$", "$5$", "$7$", "$15$"],
    correct: "B",
    explanation: "Subtract 7 from both sides to get $3x = 15$, then divide by 3.",
  }),
  make({
    id: "geo",
    topic_cluster: "Right triangles",
    difficulty_level: 5,
    question_text:
      "In right triangle $RST$, the right angle is at $T$, $RT = 12$, and $ST = 5$. What is the length of $RS$?",
    choices: ["$7$", "$13$", "$17$", "$60$"],
    correct: "B",
    explanation: "By the Pythagorean theorem, $RS^2 = 12^2 + 5^2 = 169$, so $RS = 13$.",
    figure_kind: "geometric",
    figure_geometry_data: {
      kind: "geometric",
      shapes: [
        {
          kind: "triangle",
          label: "RST",
          vertices_or_points: [
            { label: "R", x: 255, y: 170 },
            { label: "S", x: 425, y: 80 },
            { label: "T", x: 425, y: 170 },
          ],
        },
      ],
      angle_markings: [{ at_vertex: "T", right_angle: true }],
      length_markings: [
        { on_segment: ["R", "T"], value: "12" },
        { on_segment: ["S", "T"], value: "5" },
      ],
      notes: "Right triangle RST with the right angle at T.",
    } as StudentQuizQuestion["figure_geometry_data"],
  }),
  make({
    id: "table",
    topic_cluster: "Linear functions",
    question_text: "Which table shows a linear function with a slope of $2$?",
    choices: ["", "", "", ""],
    correct: "C",
    explanation: "In table C, each time $x$ grows by 1, $y$ grows by 2.",
  }),
  make({
    id: "numeric",
    topic_cluster: "Ratios",
    question_text:
      "A recipe uses 3 cups of flour for every 2 cups of milk. How many cups of flour are needed for 8 cups of milk?",
    correct: "12",
    explanation:
      "The ratio is 3 to 2, so 8 cups of milk need $8 \\times \\frac{3}{2} = 12$ cups of flour.",
  }),
  // the same words with no passage of their own, as the bank keeps most: side by side on a wide screen, one
  // under the other on a tablet held upright
  make({
    id: "rw-one",
    subject: "reading",
    topic_cluster: "Command of evidence",
    question_text: `${PASSAGE}\n\nWhich choice best states the caution that some club members raise?`,
    choices: [
      "The fixtures may be brighter than the lights they replaced.",
      "Drier weather may explain the higher counts.",
      "The park is too far from the city.",
      "Counting stars by eye is less reliable.",
    ],
    correct: "B",
    explanation: "The last sentence says the counts might also reflect drier weather.",
  }),
];

// Table answer choices for the "table" question.
const tables = [
  [
    ["0", "1"],
    ["1", "2"],
    ["2", "4"],
  ],
  [
    ["0", "2"],
    ["1", "2"],
    ["2", "2"],
  ],
  [
    ["0", "1"],
    ["1", "3"],
    ["2", "5"],
  ],
  [
    ["0", "0"],
    ["1", "1"],
    ["2", "4"],
  ],
];
FIXTURE[3].q.answer_choices = FIXTURE[3].q.answer_choices.map((c, i) => ({
  ...c,
  choice_text: "",
  choice_table_data: { header_row: ["$x$", "$y$"], rows: tables[i] },
}));

const factors = (a: number) => `$h(x) = -3(x - ${a})(x + 7)^2$`;
const system = (a: string) =>
  `$\\begin{cases} r + s = 340 \\\\ ${a}r + 0.35s = 127.25 \\end{cases}$`;
/** Answers wider than a phone at the largest text: a product, points, a system, a sum. */
/** Words that are held together and are wider than a narrow phone at the largest text. */
export const WIDE_WORDS = [
  make({
    id: "wide-words",
    question_text:
      "A circle has an area of $2916\\pi$ square centimeters. The Allentown-Bethlehem-Easton dendrochronologist—who drew it—asks for its radius in centimeters.",
    choices: ["$54$ square centimeters", "$108$ cubic millimeters", "54", "$1,458$"],
    correct: "A",
    explanation: "Take the square root.",
  }),
];

export const WIDE_MATH = [
  make({
    id: "wide",
    question_text:
      "The graph of $h(x) = (x - 5)^2(x + 8)(x - 14)^2(x^2 + 9)$ is shown. Which of these is another way to write it?",
    choices: [factors(5), "$(-5, 3), (0, -7), (9, 16)$", system("0.45"), "$h(x) = 8x^2 + 6x + 15$"],
    correct: "A",
    explanation: "Multiply the factors.",
  }),
];

const steps = make({
  id: "wide-steps",
  question_text:
    "If $\\frac{5}{8}(n - 3) - 44 = \\frac{7}{8}(n - 3) + 52$, which equation has the same solution?",
  choices: [
    "$(n + 6)^2 + (n - 9)^2 = 41$",
    "$(n - 6)^2 + (n + 9)^2 = 7$",
    "$(n + 6)^2 + (n - 9)^2 = 7$",
    "$(n - 6)^2 + (n + 9)^2 = 41$",
  ],
  correct: "A",
  explanation: "Work it out line by line.",
});
/** A long formula in the question, in a step and in the answers as the explanation repeats them. */
export const WIDE_STEPS = [
  {
    ...steps,
    key: {
      ...steps.key,
      studentAnswer: "B",
      explanation_parts: {
        v: 2,
        next: "Look at the signs first.",
        parts: {
          a: { in: "A", words: "(n + 6)^2 + (n - 9)^2" },
          b: { in: "B", words: "(n - 6)^2 + (n + 9)^2" },
        },
        steps: [
          {
            out: ["B", "D"],
            say: "The signs of choices B and D are turned around.",
            lead: "Compare the left sides",
            math: "\\begin{aligned}&(n-(-6))^2+(n-9)^2=41\\\\&(n+6)^2+(n-9)^2=41\\end{aligned}",
            tint: { b: "bad" },
          },
        ],
        wrong: [
          { answer: "B", say: "Choice B turns the signs around.", tint: { b: "bad" } },
          { answer: "C", say: "Choice C ends in 7.", tint: { a: "bad" } },
          { answer: "D", say: "Choice D turns the signs around.", tint: { a: "bad" } },
        ],
        meanings: [],
      },
    } as StudentQuizReview,
  },
];

/** Every sign that a question turns on, in the words, on a line of its own, in an answer and in an explanation. */
export const SIGNS = [
  make({
    id: "signs",
    question_text:
      "If $y = 2x + k$ and $x - 3 \\le 5$, which equation must be true when $k \\ge -4$ and $z \\ne 7$?\n\n$$\\sqrt{x + 9} = \\frac{x - 1}{2}$$",
    choices: [
      "$y = -2x + 3^{n - 1}$",
      "$y \\ge \\sqrt{2x + 1}$",
      "$y \\le \\frac{3}{4} + x^{-2}$",
      "$a_{n + 1} = \\frac{x + 5}{y = 1}$",
    ],
    correct: "A",
    explanation:
      "Put $k = 3^{n - 1}$ into $y = 2x + k$. Then $x - 3 \\le 5$ and $k \\ge -4$, so $\\sqrt{x + 9} = \\frac{x - 1}{2}$.",
  }),
];

const two = FIGURE_SAMPLES.histograms;
const graphs = make({
  id: "two-graphs",
  question_text: two.text,
  choices: two.choices,
  correct: "B",
  explanation: two.why,
});
/** Two graphs side by side, laid out at the width they get. */
export const TWO_GRAPHS = [
  { ...graphs, q: { ...graphs.q, figure_kind: "chart" as const, figure_spec: two.spec } },
];

/** A curve on a coordinate plane, laid out again for a narrow pane. */
const planeFrame = { x: [-2, 6] as [number, number], y: [-4, 6] as [number, number], step: 1 };
const plane = make({
  id: "plane",
  question_text:
    "The graph of $y = g(x)$ is shown. For what value of $x$ does $g(x)$ reach its minimum?",
  choices: ["−3", "0", "2", "4"],
  correct: "C",
  explanation: "The curve turns at (2, −3).",
});
export const PLANE = [
  {
    ...plane,
    q: {
      ...plane.q,
      figure_kind: "graph" as const,
      figure_spec: {
        version: FIGURE_SPEC_VERSION,
        type: "plane" as const,
        frame: { ...planeFrame, xLabel: "x", yLabel: "y" },
        parts: [
          curve("g", "y=(x-2)^2-3", (x) => (x - 2) ** 2 - 3, planeFrame),
          { kind: "point" as const, id: "V", x: 2, y: -3, on: ["g"] },
        ],
        labels: [{ text: "(2, −3)", on: "V" }],
        marks: [],
      },
    },
  },
];

/** A longer set of simple items for navigator and progress tests. */
export function longSet(length: number) {
  return Array.from({ length }, (_, i) =>
    make({
      id: `n${i + 1}`,
      question_text: `What is $${i + 2} \\times 3$?`,
      choices: [`$${(i + 2) * 3}$`, `$${(i + 2) * 3 + 1}$`, `$${(i + 2) * 3 - 1}$`, `$${i + 2}$`],
      correct: "A",
      explanation: `Multiply ${i + 2} by 3.`,
    })
  );
}
