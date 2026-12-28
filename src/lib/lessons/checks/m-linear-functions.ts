import type { LessonChecks } from "./types";

// Solved blind from the questions alone.
const checks: LessonChecks = {
  quiz: [
    // 8n + 20 = 100
    (100 - 20) / 8,
    // 31 is the output, so the rule is set equal to 31
    { index: 1 },
    // -2(-5) + 1 = 11; without the parentheses the product became a subtraction
    { index: 2 },
    // f(x) = 4 gives the output, so 3x + 5 = 4 has to be solved; the others give the input
    { index: 2 },
    (x) => 5 * (x + 3) - 2,
  ],
  tries: [
    [-5 * -2 + 8, -4 * -5 + 3],
    // 40k + 60 = 260; 4k + 12 = 48
    [(260 - 60) / 40, (48 - 12) / 4],
  ],
};

export default checks;
