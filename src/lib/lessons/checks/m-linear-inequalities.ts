import type { LessonChecks } from "./types";

// Solved blind from the questions alone; every point was tested in both inequalities.
const checks: LessonChecks = {
  quiz: [
    // 4 <= 7 and 4 > 3; (1, 4) fails because 4 > 4 is false
    [2, 4],
    // -4x > 12, and dividing by -4 flips the sign: x < -3
    { index: 0 },
    // steps 1 and 2 are right; step 3 divides by -2 without flipping, so x >= -2 is right
    { index: 3 },
    // slope (3 + 1) / 2 = 2, y-intercept -1, solid and shaded above
    { index: 1 },
    // k > 3(2) - 5 = 1 and k <= (14 - 2) / 2 = 6, so only the edge value 6 is offered
    (14 - 2) / 2,
  ],
  tries: [
    [
      // -2x > 8, flip: x < -4
      { index: 0 },
      // -5x <= 15, flip: x >= -3
      { index: 2 },
    ],
    [
      // 2 < 6 and 5 >= 4
      [3, 2],
      // 3 >= 1 and 4 < 6
      [1, 3],
    ],
  ],
};

export default checks;
