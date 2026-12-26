import type { LessonChecks } from "./types";

// Solved blind from the questions alone.
const checks: LessonChecks = {
  quiz: [
    // 4x + 4 = x + 4 gives x = 0 only; the others are always true or never true
    { index: 2 },
    // the second equation is 3 times the first, constant included
    { index: 0 },
    // -15 is 3 times -5, so k is 3 times 2; 9 is not 3 times 4, so the lines are parallel
    2 * (-15 / -5),
    // 3a + 5 = 11 gives a = 2, and b = -2a
    -2 * ((11 - 5) / 3),
    // 2 is 6 times 1/3, so a = 6(1/2) and c = 6(4)
    6 * (1 / 2) + 6 * 4,
  ],
  tries: [
    [
      // 6x + 2 = 6x + 5 is never true
      { index: 0 },
      // 3x + 8 = 3x + 8 is always true
      { index: 3 },
    ],
    // equal x-coefficients, with constants that differ (-4 and 7; 3 and -5)
    [4 + 2, 3 * 2 - 1],
    // k over 6 equals 2 over 4 (5/9 differs); k over 9 equals 5 over 15 (4/6 differs)
    [(6 * 2) / 4, (9 * 5) / 15],
  ],
};

export default checks;
