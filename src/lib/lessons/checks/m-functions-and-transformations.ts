import type { LessonChecks } from "./types";

// Solved blind from the questions alone.
const checks: LessonChecks = {
  quiz: [
    2 * 2 ** 3 - 5,
    { index: 0 }, // work from the inside out: f(1) = 5, then g(5)
    (-3) ** 2 + 4 * -3,
    (x) => x ** 2 + 2 * x - (3 * x - 1),
    (5 - 2) ** 2 - 4 * (5 - 2) + 3,
  ],
  tries: [
    [(3 * 2 - 2) ** 2 + 1, (1 + 4) ** 2 - 5],
    [(4 ** 2 + 5) / (4 - 1), (3 ** 2 - 3) / (3 + 2)],
    // the inside of the root equals the output squared
    [5 ** 2 - 7, 6 ** 2 - 4],
  ],
};

export default checks;
