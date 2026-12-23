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
  so: string;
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
      why: "Choice A only explains why the captain tugs at the knots. She also counts the life vests and calls for a forecast, so the main idea has to cover more than whether her crew can tie the ropes.",
    },
    how: "To find the main idea, look at what the captain does and what the text says about each thing. She checks three things before the ferry sails, and all three had already been taken care of:",
    so: "When a passenger asks whether something is wrong, she laughs and says that nothing is. She makes sure everything is fine even though she has no reason to worry, which is what choice C says.",
    inChoice: {
      A: "This explains why she tugs at the knots, but not why she counts the life vests or calls for a forecast.",
      B: "The forecast hadn't changed since breakfast, and she laughs when a passenger asks about trouble, so nothing suggests that she's afraid of the weather.",
      C: "This explains the knots, the life vests and the forecast, because all three were already fine when she checked them.",
      D: "She does inspect the ferry carefully, but the text never mentions a problem, so there's nothing for her to hide.",
    },
    task: "Find it yourself",
    carry:
      "When a question asks for the main idea, list what the person does and look for the choice that explains the whole list.",
  },
  math: {
    sample: bare(math),
    yours: {
      letter: "D",
      why: "Choice D comes from multiplying 9 by \\(\\sqrt{3}\\) when you needed to divide. The height is longer than the short side of each half, so the short side has to come out smaller than 9.",
    },
    how: "The height splits the equilateral triangle into two 30-60-90 triangles. In each one, the height is across from the \\(60^\\circ\\) angle, which makes it \\(\\sqrt{3}\\) times as long as the short side. That means you can divide 9 by \\(\\sqrt{3}\\) to get the short side and work up from there:",
    so: "The short side is half of a full side, so you double it to get \\(6\\sqrt{3}\\). The triangle has three equal sides, which makes the perimeter \\(18\\sqrt{3}\\) inches.",
    inChoice: {
      A: "This treats 9 as the length of a full side, but 9 is the height, and the slanted sides are longer than the height.",
      B: "Each full side is \\(6\\sqrt{3}\\) inches long, and three of them add up to \\(18\\sqrt{3}\\) inches.",
      C: "This treats 9 as the short side, across from the \\(30^\\circ\\) angle, but the height is across from the \\(60^\\circ\\) angle.",
      D: "This comes from multiplying 9 by \\(\\sqrt{3}\\) when you needed to divide, so the short side comes out longer than the height.",
    },
    task: "Build it yourself",
    carry:
      "Before you multiply or divide by \\(\\sqrt{3}\\), check which angle your number is across from.",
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
    { name: "Knots", is: "Her crew had already tied them." },
    { name: "Life vests", is: "The number was already painted on the locker." },
    { name: "Forecast", is: "It hadn't changed since breakfast." },
  ],
  math: [
    { name: "Short side", is: "\\(9 \\div \\sqrt{3} = 3\\sqrt{3}\\)" },
    { name: "Full side", is: "\\(2 \\cdot 3\\sqrt{3} = 6\\sqrt{3}\\)" },
    { name: "Perimeter", is: "\\(3 \\cdot 6\\sqrt{3} = 18\\sqrt{3}\\)" },
  ],
};
