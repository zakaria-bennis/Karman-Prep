// The two made-up questions and every word their explanations say.
import type { LayoutSample } from "../explanation-layouts/sample";
import reading from "../explanation-layouts/skills/rw-main-idea.json";
import math from "../explanation-layouts/skills/m-right-triangles.json";

export type On = "reading" | "math";

export type Said = { letter: string; why: string };

export type Lesson = {
  sample: LayoutSample;
  /** What they answered and why it fails, then the right one and why it holds. */
  yours: Said;
  right: Said;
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
      why: "It explains only the knots. She also checks the life vests and the forecast.",
    },
    right: {
      letter: "C",
      why: "It covers all three checks. Each one was already fine, and she checked anyway.",
    },
    inChoice: {
      A: "Explains only the knots.",
      B: "The forecast hadn't changed, and she laughs. She isn't afraid.",
      C: "Covers all three checks.",
      D: "She is careful, but the text never gives her a problem to hide.",
    },
    task: "See it in the passage",
    carry: "List what the person does. The main idea covers the whole list.",
  },
  math: {
    sample: bare(math),
    yours: {
      letter: "D",
      why: "It multiplies 9 by \\(\\sqrt{3}\\). That makes the short side longer than the height.",
    },
    right: {
      letter: "B",
      why: "The height is \\(\\sqrt{3}\\) times the short side, so divide 9 by \\(\\sqrt{3}\\).",
    },
    inChoice: {
      A: "Uses 9 as an edge. The slanted edge is longer than the height.",
      B: "Three edges of \\(6\\sqrt{3}\\).",
      C: "Puts 9 across from \\(30^\\circ\\). It is across from \\(60^\\circ\\).",
      D: "Multiplies by \\(\\sqrt{3}\\) where it should divide.",
    },
    task: "See it on the triangle",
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

/** The solution, a line for each length. The board's height is given. */
export const WORK: { name: string; how?: string; value: string }[] = [
  { name: "Height", value: "9" },
  { name: "Short side", how: "9 \\div \\sqrt{3}", value: "3\\sqrt{3}" },
  { name: "Edge", how: "2 \\cdot 3\\sqrt{3}", value: "6\\sqrt{3}" },
  { name: "Perimeter", how: "3 \\cdot 6\\sqrt{3}", value: "18\\sqrt{3}" },
];
