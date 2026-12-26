import type { LessonChecks } from "./types";

// Solved blind from the questions alone.
const checks: LessonChecks = {
  quiz: [
    // 80 - 4c = 32
    (80 - 32) / 4,
    // the start is the cost at s = 0, the 25 dollar fee; then T = 25 + 40s
    { index: 0 },
    // the pool drains, so the 150 is taken away each minute
    { index: 3 },
    // 4 dollars a program and 9 a poster, 315 in all
    { index: 2 },
    // m miles use m / 30 gallons, taken from 14
    (m) => 14 - m / 30,
  ],
  tries: [
    [(m) => 50 + 30 * m, (d) => 4 + 2 * d],
    // 900 - 20m = 300; 30 - 2h = 12
    [(900 - 300) / 20, (30 - 12) / 2],
  ],
};

export default checks;
