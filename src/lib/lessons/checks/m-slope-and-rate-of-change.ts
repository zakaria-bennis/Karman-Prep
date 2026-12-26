import type { LessonChecks } from "./types";

// Solved blind from the questions alone.
const checks: LessonChecks = {
  quiz: [
    (64 - 92) / (5 - 1),
    // both changes in the same order, then height over weeks: 6 / 4 = 1.5 centimeters a week
    { index: 0 },
    // y went second minus first, x went first minus second; the slope is -8 / 4 = -2
    { index: 3 },
    // 4y = 20 - 3x
    -3 / 4,
    // whole distance over whole time
    (12 + 21) / (1 + 2),
  ],
  tries: [
    [(-2 - 8) / (3 - -1), (3 - -1) / (2 - -4)],
    [(34 - 50) / (5 - 1), (24 - 14) / (8 - 3)],
  ],
};

export default checks;
