// The two made-up questions and every word their explanations say.
import type { LayoutSample } from "../explanation-layouts/sample";
import reading from "../explanation-layouts/skills/rw-main-idea.json";
import math from "../explanation-layouts/skills/m-right-triangles.json";

export type On = "reading" | "math";

export type Said = { letter: string; name: string; more: string };

export type Lesson = {
  sample: LayoutSample;
  title: string;
  /** What they answered and why it fails, then the right one and why it holds. */
  yours: Said;
  right: Said;
  /** A line for each choice, shown inside it when it is tapped. */
  inChoice: Record<string, string>;
  task: string;
  done: string;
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
    title: "The answer is C",
    yours: {
      letter: "A",
      name: "Explains only the knots",
      more: "Not the life vests, and not the forecast.",
    },
    right: {
      letter: "C",
      name: "Covers all three checks",
      more: "Each one was already fine. She checked anyway.",
    },
    inChoice: {
      A: "Explains only the knots.",
      B: "The forecast hadn't changed, and she laughs. She isn't afraid.",
      C: "Covers all three checks.",
      D: "She is careful, but the text never gives her a problem to hide.",
    },
    task: "Find the proof",
    done: "C fits all three",
    carry: "List what the person does. The main idea covers the whole list.",
  },
  math: {
    sample: bare(math),
    title: "The answer is B",
    yours: {
      letter: "D",
      name: "Multiplies 9 by \\(\\sqrt{3}\\)",
      more: "The short side comes out longer than the height.",
    },
    right: {
      letter: "B",
      name: "Divides 9 by \\(\\sqrt{3}\\)",
      more: "Double that for an edge. Three edges make \\(18\\sqrt{3}\\).",
    },
    inChoice: {
      A: "Uses 9 as an edge. The slanted edge is longer than the height.",
      B: "Three edges of \\(6\\sqrt{3}\\).",
      C: "Puts 9 across from \\(30^\\circ\\). It is across from \\(60^\\circ\\).",
      D: "Multiplies by \\(\\sqrt{3}\\) where it should divide.",
    },
    task: "Build the triangle",
    done: "It fits",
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
