import type { LessonChecks } from "./types";

// Solved blind from the questions alone.
const checks: LessonChecks = {
  quiz: [
    // up 5: add 5 to the output
    (x) => 4 * x - 9 + 5,
    // every point of the x-axis has y = 0
    { index: 2 },
    // y = -(2/5)x + 2: negative slope, y-intercept 2
    { index: 0 },
    // 6 + 2(0) = 6; the others cross at x = -6, 3 and 0
    { index: 1 },
    // 6k - 3(0) = 24
    24 / 6,
  ],
  tries: [
    // y = 0 in each
    [
      [24 / 3, 0],
      [30 / 2, 0],
    ],
    // right 4: x becomes x - 4; left 3: x becomes x + 3
    [(x) => 3 * (x - 4) - 2, (x) => -2 * (x + 3) + 1],
  ],
};

export default checks;
