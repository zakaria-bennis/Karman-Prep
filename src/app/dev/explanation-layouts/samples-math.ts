// Made-up Math questions for /dev/explanation-layouts, each explained as the bank does.
import { FIGURE_SPEC_VERSION, type FigureSpec } from "@/lib/figures/engine/spec";
import { lines, type LayoutSample } from "./sample";

export const linear: LayoutSample = {
  title: "Equation",
  subject: "math",
  skill: "m-solving-linear-equations",
  text: "If \\(3(x - 4) = x + 10\\), what is the value of \\(x\\)?",
  choices: ["\\(3\\)", "\\(7\\)", "\\(11\\)", "\\(22\\)"],
  correct: "C",
  picked: "B",
  plain: lines(
    "What it asks: the value of \\(x\\) that makes both sides equal.",
    "",
    "1. Multiply out the left side: \\(3x - 12 = x + 10\\). The \\(3\\) multiplies both terms inside.",
    "2. Subtract \\(x\\) from both sides: \\(2x - 12 = 10\\). Now \\(x\\) is on one side only.",
    "3. Add \\(12\\) to both sides: \\(2x = 22\\).",
    "4. Divide both sides by \\(2\\): \\(x = 11\\).",
    "",
    "Check: \\(3(11 - 4) = 21\\) and \\(11 + 10 = 21\\), so the sides match.",
    "",
    "The answer is \\(11\\).",
    "",
    "Why the others are wrong:",
    "• \\(3\\): this subtracts \\(4\\) from \\(10\\) and halves the result, so the \\(4\\) is never multiplied.",
    "• \\(7\\): this multiplies only the \\(x\\) by \\(3\\) and leaves the \\(4\\) alone.",
    "• \\(22\\): this is the value of \\(2x\\), not of \\(x\\). The last step was skipped.",
    "",
    "Tip: When a number sits in front of brackets, it multiplies everything inside them."
  ),
};

export const system: LayoutSample = {
  title: "Calculator",
  subject: "math",
  skill: "m-solving-systems",
  text: "The solution to the system of equations \\(y = 2x - 1\\) and \\(3x + 2y = 26\\) is \\((x, y)\\). What is the value of \\(y\\)?",
  choices: ["\\(4\\)", "\\(5\\)", "\\(7\\)", "\\(9\\)"],
  correct: "C",
  picked: "A",
  plain: lines(
    "What it asks: the \\(y\\) of the one point that is on both lines.",
    "",
    "1. Put the first equation into the second: \\(3x + 2(2x - 1) = 26\\).",
    "2. Clear the brackets and combine: \\(7x - 2 = 26\\).",
    "3. Solve for \\(x\\): \\(x = 4\\).",
    "4. Put it back in: \\(y = 2(4) - 1 = 7\\).",
    "",
    "The answer is \\(7\\).",
    "",
    "Why the others are wrong:",
    "• \\(4\\): this is the value of \\(x\\), not of \\(y\\).",
    "• \\(5\\): this puts \\(3\\) in for \\(x\\).",
    "• \\(9\\): this adds \\(1\\) at the end instead of subtracting it.",
    "",
    "Tip: Before you answer, look back at which letter the question wants."
  ),
  parts: {
    v: 1,
    short:
      "The solution is the point on both lines, \\((4, 7)\\), and the question wants its \\(y\\).",
    steps: [
      {
        title: "Put one into the other",
        text: "The first equation already says what \\(y\\) is, so write that in place of \\(y\\).",
        math: "3x + 2(2x - 1) = 26",
      },
      { title: "Clear the brackets", text: "Combine the \\(x\\) terms.", math: "7x - 2 = 26" },
      { title: "Solve for \\(x\\)", text: "Add \\(2\\), then divide by \\(7\\).", math: "x = 4" },
      {
        title: "Put it back in",
        text: "The question asks for \\(y\\), so there is one more step.",
        math: "y = 2(4) - 1 = 7",
      },
    ],
    wrong: {
      A: "That is \\(x\\), not \\(y\\)",
      B: "Puts \\(3\\) in for \\(x\\)",
      D: "Adds \\(1\\) at the end instead of subtracting it",
    },
    calculator: [
      {
        line: "y=2x-1",
        why: "Type the first equation just as it is.",
        view: { left: -4, right: 12, bottom: -3, top: 13 },
      },
      { line: "3x+2y=26", why: "Type the second one too. It does not need solving for \\(y\\)." },
      {
        why: "The lines cross at \\((4, 7)\\). The question wants \\(y\\), so the answer is \\(7\\).",
      },
    ],
    tip: "Before you answer, look back at which letter the question wants.",
  },
};

const ladder: FigureSpec = {
  version: FIGURE_SPEC_VERSION,
  type: "geometry2d",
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
    { text: "10 ft", on: "ladder" },
  ],
  marks: [{ kind: "right_angle", on: ["corner"] }],
};

export const triangle: LayoutSample = {
  title: "Figure",
  subject: "math",
  skill: "m-right-triangles",
  text: "A ladder leans against a wall. Its foot is 6 feet from the wall, and its top touches the wall 8 feet above the ground. The wall meets the ground at a right angle. How long is the ladder, in feet?",
  choices: ["\\(7\\)", "\\(10\\)", "\\(14\\)", "\\(100\\)"],
  correct: "B",
  picked: "C",
  figure: ladder,
  plain: lines(
    "What it asks: the longest side of a right triangle whose shorter sides are \\(6\\) and \\(8\\).",
    "",
    "1. Draw it: the wall, the ground and the ladder make a right triangle. The ladder is across from the right angle.",
    "2. Use the Pythagorean theorem: \\(c^2 = 6^2 + 8^2\\).",
    "3. Add the squares: \\(c^2 = 100\\).",
    "4. Take the square root: \\(c = 10\\).",
    "",
    "The answer is \\(10\\).",
    "",
    "Why the others are wrong:",
    "• \\(7\\): this averages \\(6\\) and \\(8\\).",
    "• \\(14\\): this adds \\(6\\) and \\(8\\) without squaring them.",
    "• \\(100\\): this is \\(c^2\\), before the square root.",
    "",
    "Tip: \\(6\\), \\(8\\), \\(10\\) is the \\(3\\), \\(4\\), \\(5\\) triangle doubled."
  ),
};

export const typed: LayoutSample = {
  title: "Typed",
  subject: "math",
  skill: "m-systems-in-context",
  text: "A bakery sells muffins for \\(\\$3\\) each and loaves of bread for \\(\\$5\\) each. On Monday it sold 40 items and took in \\(\\$164\\). How many loaves of bread did it sell?",
  choices: [],
  correct: "22",
  picked: "18",
  plain: lines(
    "What it asks: how many of the \\(40\\) items were loaves.",
    "",
    "1. Name the unknowns: \\(m + b = 40\\), where \\(m\\) is muffins and \\(b\\) is loaves.",
    "2. Write the money: \\(3m + 5b = 164\\).",
    "3. Swap \\(m\\) out: \\(3(40 - b) + 5b = 164\\).",
    "4. Clear the brackets: \\(120 + 2b = 164\\).",
    "5. Solve: \\(b = 22\\).",
    "",
    "Check: \\(18\\) muffins and \\(22\\) loaves cost \\(54 + 110 = 164\\) dollars.",
    "",
    "The answer is \\(22\\).",
    "",
    "A common slip: stopping at \\(18\\), which is the number of muffins.",
    "",
    "Tip: Swap out the letter you do not want, and the one you do want is left."
  ),
};

export const percent: LayoutSample = {
  title: "Percent",
  subject: "math",
  skill: "m-percentages",
  text: "A jacket's price was raised by \\(20\\%\\) and then cut by \\(20\\%\\). The final price is what percent of the original price?",
  choices: ["\\(80\\%\\)", "\\(96\\%\\)", "\\(100\\%\\)", "\\(104\\%\\)"],
  correct: "B",
  picked: "C",
  strategy: lines(
    "1. Type \\(100 \\cdot 1.2 \\cdot 0.8\\). Starting from 100 makes the result a percent.",
    "2. Read the result, 96."
  ),
  plain: lines(
    "What it asks: the final price compared with the first price.",
    "",
    "1. Turn each change into a multiplier. Up \\(20\\%\\) is times \\(1.2\\). Down \\(20\\%\\) is times \\(0.8\\).",
    "2. Multiply them. The second change is taken from the raised price, so the two multipliers are multiplied, not added: \\(1.2 \\cdot 0.8 = 0.96\\).",
    "3. Read it as a percent. \\(0.96\\) of the original is \\(96\\%\\).",
    "",
    "The answer is \\(96\\%\\).",
    "",
    "Why the others are wrong:",
    "• \\(80\\%\\): this uses only the cut and forgets the raise.",
    "• \\(100\\%\\): this assumes the two changes undo each other, but the cut is taken from a bigger price.",
    "• \\(104\\%\\): this adds the difference instead of taking it away.",
    "",
    "Tip: Start from \\(100\\) and follow the money. Percent changes multiply."
  ),
};

export const chance: LayoutSample = {
  title: "Table math",
  subject: "math",
  skill: "m-probability",
  text: "The table shows how 120 visitors to a park arrived and whether they stayed past noon. If a visitor who came by bus is chosen at random, what is the probability that the visitor stayed past noon?",
  extra: {
    figure_kind: "table",
    figure_table_data: {
      header_row: ["", "Stayed", "Left", "Total"],
      rows: [
        ["Bus", "18", "27", "45"],
        ["Car", "42", "33", "75"],
        ["Total", "60", "60", "120"],
      ],
    },
  },
  choices: [
    "\\(\\frac{18}{120}\\)",
    "\\(\\frac{18}{60}\\)",
    "\\(\\frac{18}{45}\\)",
    "\\(\\frac{45}{120}\\)",
  ],
  correct: "C",
  picked: "A",
  plain: lines(
    "What it asks: of the bus visitors only, how many stayed.",
    "",
    "1. Shrink the group. “A visitor who came by bus” means only the Bus row counts, and its total is \\(45\\).",
    "2. Count the ones you want. In the Bus row, \\(18\\) stayed.",
    "3. Divide. The probability is \\(\\frac{18}{45}\\).",
    "",
    "The answer is \\(\\frac{18}{45}\\).",
    "",
    "Why the others are wrong:",
    "• \\(\\frac{18}{120}\\): this divides by every visitor, not just the ones who took the bus.",
    "• \\(\\frac{18}{60}\\): this divides by everyone who stayed, which answers a different question.",
    "• \\(\\frac{45}{120}\\): this is the chance that a visitor came by bus.",
    "",
    "Tip: The words after “if” choose the bottom of the fraction."
  ),
};

/** Text that is not in the bank's shape: shown whole, as it always was. */
export const loose: LayoutSample = {
  title: "Old text",
  subject: "math",
  skill: "m-linear-functions",
  text: "The function \\(f\\) is defined by \\(f(x) = 4x + 6\\). What is the value of \\(f(3)\\)?",
  choices: ["\\(13\\)", "\\(18\\)", "\\(22\\)", "\\(36\\)"],
  correct: "B",
  picked: "A",
  plain:
    "Substituting 3 for x gives f(3) = 4(3) + 6, which is 12 + 6, or 18. Adding 4, 3 and 6 without multiplying gives 13, and multiplying 4 by the sum of 3 and 6 is a common slip too.",
};
