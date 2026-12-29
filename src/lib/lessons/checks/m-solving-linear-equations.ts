import type { LessonChecks } from "./types";

// Solved blind from the questions alone.
const checks: LessonChecks = {
  quiz: [
    // times 6: 3x + 2(x + 4) = 48
    (48 - 2 * 4) / (3 + 2),
    // 15 is a multiple of both 5 and 3, and both sides get the same factor
    { index: 2 },
    // -2 times -3 is +6, so line 1 should read 7 - 2x + 6 = 5
    { index: 0 },
    // 9x + 21 is 1.5 times 6x + 14
    (9 / 6) * 38,
    // with u = x - 4: 3u / 2 = u + 5, so u / 2 = 5
    (4 + 1) / (3 / 2 - 1),
  ],
  tries: [
    // 4x - 12 = 8; -2x + 22 = 6
    [(8 + 6 + 6) / (6 - 2), (6 - 12 - 10) / (3 - 5)],
    // times 4: 2x + x + 3 = 24; times 6: 2x + x + 3 = 30
    [(4 * 6 - 3) / (2 + 1), (6 * 5 - 3) / (2 + 1)],
    [18 / (6 - 4), 35 / (8 - 3)],
  ],
};

export default checks;
