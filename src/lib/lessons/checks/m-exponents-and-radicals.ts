import type { LessonChecks } from "./types";

// Solved blind from the questions alone.
const checks: LessonChecks = {
  quiz: [
    { index: 1 }, // (2x + 8)/2 = x + 4: the 2 divides both terms
    { index: 1 }, // with every factor a power of x, the exponents add and subtract
    { index: 0 }, // 2/3 + 3/4 = 17/12; he found 2/3 times 3/4 = 1/2
    (x) => x ** 6,
    (x) => x ** (5 / 3 + 1 / 3),
  ],
  tries: [
    [(x) => (3 * x ** 2) ** 3 / (9 * x ** 4), (x) => (2 * x ** 4) ** 3 / (4 * x ** 7)],
    [(x) => 5 / (x - 3) - 2 / (x + 3), (x) => 6 / (x - 1) - 4 / (x + 1)],
    // m over the root equals the other side's exponent: m/4 = 2/3 and m/5 = 3/4
    [4 * (2 / 3), 5 * (3 / 4)],
  ],
};

export default checks;
