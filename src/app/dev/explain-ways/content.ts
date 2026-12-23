// The two made-up questions and every word their explanations say.
import type { LayoutSample } from "../explanation-layouts/sample";
import reading from "../explanation-layouts/skills/rw-main-idea.json";
import math from "../explanation-layouts/skills/m-right-triangles.json";

export type On = "reading" | "math";

export type Lesson = {
  sample: LayoutSample;
  /** What they picked, and why it fails. */
  yours: { letter: string; why: string };
  /** How to solve it: a line, the solution's rows (`ROWS`), and what they add up to. */
  how: string;
  so?: string;
  /** A line for each choice, shown inside it when it is tapped. */
  inChoice: Record<string, string>;
  task: string;
  carry: string;
};

const bare = (s: unknown): LayoutSample => ({
  ...(s as LayoutSample),
  plain: "Explained on the question.",
  parts: undefined,
});

export const LESSONS: Record<On, Lesson> = {
  reading: {
    sample: bare(reading),
    yours: {
      letter: "A",
      why: "A is only about the ropes. The captain also checks the life vests and the forecast.",
    },
    how: "Look at each thing she checks. Every one was already fine.",
    so: "Nothing was wrong, and she checked anyway. That is C.",
    inChoice: {
      A: "Explains only the knots.",
      B: "The forecast hadn't changed, and she laughs. She isn't afraid.",
      C: "Fits all three: the knots, the vests and the forecast.",
      D: "She is careful, but the text never gives her a problem to hide.",
    },
    task: "Find it yourself",
    carry: "List what the person does. The main idea covers the whole list.",
  },
  math: {
    sample: bare(math),
    yours: {
      letter: "D",
      why: "You multiplied 9 by \\(\\sqrt{3}\\). The short side has to be shorter than the height, so you divide.",
    },
    how: "The height cuts the triangle in half. In each half, the height is \\(\\sqrt{3}\\) times the short side.",
    inChoice: {
      A: "Uses 9 as a full side. The slanted side is longer than the height.",
      B: "Three sides of \\(6\\sqrt{3}\\).",
      C: "Puts 9 across from \\(30^\\circ\\). It is across from \\(60^\\circ\\).",
      D: "Multiplies by \\(\\sqrt{3}\\) where it should divide.",
    },
    task: "Build it yourself",
    carry: "Find the angle your number is across from before you touch \\(\\sqrt{3}\\).",
  },
};

/** The passage in pieces. `check` marks the three that show a check was not needed. */
export const PIECES: { text: string; check?: string; still?: boolean }[] = [
  { text: "Before the ferry sailed, Captain Osei walked the deck twice." },
  { text: " ", still: true },
  { text: "She tugged at each knot" },
  { text: ", ", still: true },
  { text: "though her crew had tied them", check: "Knots" },
  { text: "; ", still: true },
  { text: "she counted the life vests" },
  { text: ", ", still: true },
  { text: "though the number was painted on the locker", check: "Vests" },
  { text: "; and ", still: true },
  { text: "she called the harbor for a forecast" },
  { text: " that ", still: true },
  { text: "had not changed since breakfast", check: "Forecast" },
  { text: ". ", still: true },
  { text: "When a passenger asked whether something was wrong, she laughed." },
  { text: " ", still: true },
  { text: "“Nothing is wrong,” she said. “That is what I'm checking.”" },
];

/** Which of the three checks each choice explains. */
export const COVERS: Record<string, string[]> = {
  A: ["Knots"],
  B: ["Forecast"],
  C: ["Knots", "Vests", "Forecast"],
  D: [],
};

export const CHECKS = ["Knots", "Vests", "Forecast"] as const;
export type Check = (typeof CHECKS)[number];

/** The solution, a row for each thing found. */
export const ROWS: Record<On, { name: string; is: string }[]> = {
  reading: [
    { name: "Knots", is: "Her crew had tied them." },
    { name: "Life vests", is: "The number was painted on the locker." },
    { name: "Forecast", is: "It had not changed since breakfast." },
  ],
  math: [
    { name: "Short side", is: "\\(9 \\div \\sqrt{3} = 3\\sqrt{3}\\)" },
    { name: "Full side", is: "\\(2 \\cdot 3\\sqrt{3} = 6\\sqrt{3}\\)" },
    { name: "Perimeter", is: "\\(3 \\cdot 6\\sqrt{3} = 18\\sqrt{3}\\)" },
  ],
};
