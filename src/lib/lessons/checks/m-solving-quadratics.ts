import type { LessonChecks } from "./types";

/** The two solutions of ax^2 + bx + c = 0, smaller first (a above 0). */
const roots = (a: number, b: number, c: number) => {
  const r = Math.sqrt(b * b - 4 * a * c);
  return [(-b - r) / (2 * a), (-b + r) / (2 * a)] as const;
};
const sum = ([p, q]: readonly [number, number]) => p + q;

// Solved blind from the questions alone.
const checks: LessonChecks = {
  quiz: [
    roots(1, 2, -4)[0],
    { index: 2 }, // one side must be 0 before factoring or using the formula
    { text: "Step 4" }, // x - 3 = 0 gives x = 3, and x - 4 = 0 gives x = 4
    3 ** 2 - 2, // (x + 3)^2 = 7
    2 * roots(2, -4, -96)[1] - 4, // w(2w - 4) = 96 gives w = 8; the length is 2w - 4
  ],
  tries: [
    [roots(1, 2, -35)[1], roots(1, -1, -30)[1]],
    [sum(roots(3, -24, 10)), sum(roots(2, 18, -7))],
    [roots(1, -6, 2)[1], roots(1, 2, -2)[1]],
  ],
};

export default checks;
