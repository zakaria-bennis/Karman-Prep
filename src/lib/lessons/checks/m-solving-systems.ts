import type { LessonChecks } from "./types";
// y = 3x - 4 into 2x + y = 26: 5x = 30.
const q0x = (26 + 4) / 5;
// 2x + 5y = 24 (times 2) and 3x - 2y = 17 (times 5), add: 19x = 133.
const q4x = (2 * 24 + 5 * 17) / (2 * 2 + 5 * 3);
const q4y = (24 - 2 * q4x) / 5;

/** The solution (x, y) of ax + by = c and dx + ey = f. */
function solve(a: number, b: number, c: number, d: number, e: number, f: number): [number, number] {
  const det = a * e - b * d;
  return [(c * e - b * f) / det, (a * f - c * d) / det];
}
const sum = (...k: [number, number, number, number, number, number]) => {
  const [x, y] = solve(...k);
  return x + y;
};

const checks: LessonChecks = {
  quiz: [
    3 * q0x - 4,
    // 2(2x - 5y = 18) gives 4x - 10y = 36; subtracting it from the first cancels x.
    { text: "Multiply the second equation by 2, then subtract it from the first" },
    { text: "the 7 must be doubled too" },
    // -3y and +3y cancel when added.
    { text: "4x - 3y = 5" },
    q4x - q4y,
  ],
  // check-ins, worked out blind from the questions alone: [check-in, twin] per example
  tries: [
    // Cramer's rule for ax + by = c, dx + ey = f
    [sum(2, 3, 11, 5, -6, 14), sum(3, 1, 20, 2, -3, 6)],
    [
      [solve(-2, 1, -7, 3, 2, 21)[0], solve(-2, 1, -7, 3, 2, 21)[1]],
      [solve(-2, 1, 4, 2, 3, 36)[0], solve(-2, 1, 4, 2, 3, 36)[1]],
    ],
  ],
};

export default checks;
