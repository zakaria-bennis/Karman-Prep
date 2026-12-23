// The two made-up questions and every word their explanations say.
import type { LayoutSample } from "../explanation-layouts/sample";
import reading from "../explanation-layouts/skills/rw-main-idea.json";
import math from "../explanation-layouts/skills/m-right-triangles.json";

export type On = "reading" | "math";

export type Lesson = {
  sample: LayoutSample;
  /** In the founder's order: the answer, why theirs is wrong, why the right one is right. */
  answer: string;
  notYours: string;
  why: string;
  /** Why each choice fails (or holds), a line each: shown inside the choice when it is tapped. */
  inChoice: Record<string, string>;
  invite: string;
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
    answer: "The answer is C.",
    notYours:
      "A explains the knots and nothing else. The life vests and the forecast have nothing to do with how her crew ties a rope.",
    why: "C covers all three. Everything was already fine, and she checked it anyway.",
    inChoice: {
      A: "Explains the knots only.",
      B: "The forecast hadn't changed, and she laughs. She isn't afraid.",
      C: "Covers all three checks.",
      D: "She is careful, but the text never gives her a problem to hide.",
    },
    invite: "Find it in the text",
    carry: "Next time: list what the person does, then find the answer that covers the whole list.",
  },
  math: {
    sample: bare(math),
    answer: "The answer is B, \\(18\\sqrt{3}\\).",
    notYours:
      "D multiplies 9 by \\(\\sqrt{3}\\). That makes the short side longer than the height, and it has to be the shortest side of all.",
    why: "Divide instead. The short side is \\(3\\sqrt{3}\\), a full edge is \\(6\\sqrt{3}\\), and three edges make \\(18\\sqrt{3}\\).",
    inChoice: {
      A: "Uses 9 as an edge. The slanted edge is longer than the height.",
      B: "Three edges of \\(6\\sqrt{3}\\).",
      C: "Puts 9 across from \\(30^\\circ\\). It is across from \\(60^\\circ\\).",
      D: "Multiplies by \\(\\sqrt{3}\\) where it should divide.",
    },
    invite: "See it on a figure",
    carry: "Next time: find the angle your number is across from before you touch \\(\\sqrt{3}\\).",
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
