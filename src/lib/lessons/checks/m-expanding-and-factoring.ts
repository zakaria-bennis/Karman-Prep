import type { LessonChecks } from "./types";

// Solved blind by a second writer.
// (ax + 3)(2x - b) = 2a x^2 + (6 - ab) x - 3b: 2a = 6 and 3b = 12.
const a = 6 / 2;
const b = 12 / 3;

const checks: LessonChecks = {
  quiz: [
    (x) => 2 * x ** 2 + 6 * x - 56,
    { text: "Pull out the common factor 5" },
    { text: "x^2 + 12x + 36" },
    { text: "4x^2 - 25" },
    a + b,
  ],
  // check-ins, worked out blind from the questions alone: [check-in, twin] per example
  tries: [
    [
      (x: number) => (2 * x + 3) * (x - 5) - x * (x - 2),
      (x: number) => (x + 4) * (3 * x - 1) - 2 * x * (x + 3),
    ],
    [(x: number) => 2 * x ** 2 + 4 * x - 30, (x: number) => 4 * x ** 2 - 4 * x - 48],
  ],
};

export default checks;
