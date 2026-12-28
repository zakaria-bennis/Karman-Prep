import type { LessonChecks } from "./types";

// Solved blind from the questions alone.
const checks: LessonChecks = {
  quiz: [
    (x) => 250 * (1 - 0.04) ** x,
    { index: 0 }, // a 6% drop keeps 94% each year
    3, // the exponent t/3 grows by 1 every 3 hours
    { index: 3 }, // a percent of the balance multiplies; the other three add a fixed amount
    (t) => 800 * 1.1 ** (t / 2), // one factor of 1.1 every 2 years
  ],
  tries: [
    [(t) => 2000 * 1.03 ** t, (t) => 500 * 1.08 ** t],
    // 30/12 = 75/30 = 2.5 and 60/80 = 45/60 = 0.75, each starting from f(0)
    [(x) => 12 * (30 / 12) ** x, (x) => 80 * (60 / 80) ** x],
    [(d) => 640 * 0.5 ** (d / 5), (m) => 90 * 3 ** (m / 4)],
  ],
};

export default checks;
