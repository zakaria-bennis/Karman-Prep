// Made-up Math questions for the exam figure pictures (tests/e2e/exam-figures.spec.ts), written
// for this page and not from the bank (the repository is public). Each shows one of the figure faults
// the founder hit in a placement exam on 2026-12-09:
//   triangle    a figure marked not to scale with a short side of 2 and a long side of 30 on one line,
//               whose small right triangle at the tip was crushed when drawn true to its numbers;
//   histograms  two histograms (Data Set A and Data Set B) that should sit side by side;
//   tables      two tables that should too (founder, 2026-12-16), each with its own title.
// "triangle-traced" is the same triangle drawn as its points were traced (marked to scale, so the
// engine leaves it as it is): the picture of how the not-to-scale figure was drawn before.
import { FIGURE_SPEC_VERSION, type FigureSpec } from "@/lib/figures/engine/spec";
import type { StudentQuizQuestion } from "@/types/quiz";

function tipTriangle(notToScale: boolean): FigureSpec {
  const short = 20;
  const long = 300;
  const drop = 200;
  return {
    version: FIGURE_SPEC_VERSION,
    type: "geometry2d",
    notToScale,
    parts: [
      { kind: "point", id: "P", x: 0, y: 0 },
      { kind: "point", id: "Q", x: short, y: 0 },
      { kind: "point", id: "R", x: short + long, y: 0 },
      { kind: "point", id: "S", x: short, y: (short / (short + long)) * drop, on: ["PT"] },
      { kind: "point", id: "T", x: short + long, y: drop },
      { kind: "segment", id: "PQ", from: "P", to: "Q" },
      { kind: "segment", id: "QR", from: "Q", to: "R" },
      { kind: "segment", id: "RT", from: "R", to: "T" },
      { kind: "segment", id: "PT", from: "P", to: "T" },
      { kind: "segment", id: "QS", from: "Q", to: "S" },
      { kind: "segment", id: "PS", from: "P", to: "S" },
      { kind: "angle", id: "angQ", vertex: "Q", from: "P", to: "S" },
      { kind: "angle", id: "angR", vertex: "R", from: "P", to: "T" },
    ],
    labels: [
      { on: "P", text: "P" },
      { on: "Q", text: "Q" },
      { on: "R", text: "R" },
      { on: "S", text: "S" },
      { on: "T", text: "T" },
      { on: "PQ", text: "2" },
      { on: "QR", text: "30" },
      { on: "PS", text: "√13" },
    ],
    marks: [
      { kind: "right_angle", on: ["angQ"] },
      { kind: "right_angle", on: ["angR"] },
    ],
  };
}

const histogram = (title: string, counts: number[]): FigureSpec => ({
  version: FIGURE_SPEC_VERSION,
  type: "histogram",
  title,
  parts: [{ kind: "series", id: "h", values: counts.map((c, i) => [i, c]) }],
  frame: {
    x: [0, counts.length],
    y: [0, 10],
    step: 1,
    yStep: 2,
    xLabel: "Number of pets",
    yLabel: "Frequency",
  },
  labels: [],
  marks: [],
});

const table = (title: string, rows: string[][]): FigureSpec => ({
  version: FIGURE_SPEC_VERSION,
  type: "table",
  title,
  parts: [{ kind: "table", id: "t", header: ["Value", "Frequency"], rows }],
  labels: [],
  marks: [],
});

const tablesText =
  "The tables show the number of plants on each shelf in two shops, Data Set A and Data Set B. Which statement about the means is true?";
const tablesChoices = [
  "The mean of Data Set A is greater.",
  "The mean of Data Set B is greater.",
  "The means are equal.",
  "There is not enough information.",
];
const tablesWhy = [
  "What it asks: which data set has the larger mean.",
  "",
  "1. Data Set A: (3 × 4 + 6 × 5 + 9 × 1) ÷ 10 = 5.1.",
  "2. Data Set B: (3 × 1 + 6 × 5 + 9 × 4) ÷ 10 = 6.9.",
  "",
  "The mean of Data Set B is greater.",
].join("\n");

const triangleText =
  "In the figure shown, points P, Q and R lie on a line, and point S lies on segment PT. What is the length of segment RT?";
const triangleChoices = ["24", "32", "48", "64"];
const triangleWhy = [
  "What it asks: the length of RT, from the small right triangle PQS and the large one PRT.",
  "",
  "1. In triangle PQS, PS² = PQ² + QS², so 13 = 4 + QS² and QS = 3.",
  "2. Triangles PQS and PRT share the angle at P and each has a right angle, so they are similar.",
  "3. PR = 2 + 30 = 32, which is 16 times PQ, so RT = 16 × 3 = 48.",
  "",
  "Tip: A figure not drawn to scale is read from its numbers, not its look.",
].join("\n");

const histogramsText =
  "The histograms show the number of pets owned by each student in two classes, Data Set A and Data Set B. Which statement about the medians is true?";
const histogramsChoices = [
  "The median of Data Set A is greater.",
  "The median of Data Set B is greater.",
  "The medians are equal.",
  "There is not enough information.",
];
const histogramsWhy = [
  "What it asks: which data set has the larger median, read from each histogram.",
  "",
  "1. Data Set A has 21 values; its middle value is in the bin for 2 pets.",
  "2. Data Set B has 26 values; its middle values are in the bin for 3 pets.",
  "",
  "The median of Data Set B is greater.",
].join("\n");

/** Each sample's text, choices, right and wrong letters, explanation and figure. */
export const FIGURE_SAMPLES = {
  triangle: {
    text: triangleText,
    choices: triangleChoices,
    why: triangleWhy,
    spec: tipTriangle(true),
  },
  "triangle-traced": {
    text: triangleText,
    choices: triangleChoices,
    why: triangleWhy,
    spec: tipTriangle(false),
  },
  histograms: {
    text: histogramsText,
    choices: histogramsChoices,
    why: histogramsWhy,
    spec: [histogram("Data Set A", [2, 6, 8, 4, 1]), histogram("Data Set B", [5, 3, 2, 7, 9])],
  },
  tables: {
    text: tablesText,
    choices: tablesChoices,
    why: tablesWhy,
    spec: [
      table("Data Set A", [
        ["3", "4"],
        ["6", "5"],
        ["9", "1"],
      ]),
      table("Data Set B", [
        ["3", "1"],
        ["6", "5"],
        ["9", "4"],
      ]),
    ],
  },
} satisfies Record<
  string,
  { text: string; choices: string[]; why: string; spec: StudentQuizQuestion["figure_spec"] }
>;

/** The right letter of each sample, and a wrong one a student might pick. */
export const FIGURE_ANSWERS = {
  triangle: { correct: "C", wrong: "B" },
  "triangle-traced": { correct: "C", wrong: "B" },
  histograms: { correct: "B", wrong: "C" },
  tables: { correct: "B", wrong: "A" },
} as const;
