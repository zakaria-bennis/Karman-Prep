import type { LessonChecks } from "./types";
// k / 2 = -15 / -5, and 9/4 is not 3.
const q0k = 2 * (-15 / -5);
// m + p = 64, 3m + 12p = 300: 9p = 300 - 3 * 64.
const q4p = (300 - 3 * 64) / (12 - 3);
const q4m = 64 - q4p;

const checks: LessonChecks = {
  quiz: [
    q0k,
    { text: "b + p = 45 and 20b + 35p = 1200" },
    { text: "so the answer is y = 10" },
    // The second is the first times 3, right side included.
    { text: "3x + 6y = 18" },
    q4m - q4p,
  ],
  // check-ins, worked out blind from the questions alone: [check-in, twin] per example
  tries: [
    // c + a = total and pc + qa = money, so c = (q * total - money) / (q - p)
    [(8 * 120 - 840) / (8 - 5), (15 * 50 - 620) / (15 - 10)],
    // no solution: the x and y coefficients are in the same ratio (and the constants are not)
    [(6 * 2) / 4, (9 * 5) / 15],
  ],
};

export default checks;
