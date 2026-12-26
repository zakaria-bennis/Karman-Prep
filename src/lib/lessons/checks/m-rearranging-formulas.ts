import type { LessonChecks } from "./types";

// Solved blind from the questions alone; each index was also confirmed by putting numbers in.
const checks: LessonChecks = {
  quiz: [
    // T - 40 = 15h
    (T) => (T - 40) / 15,
    // w is under the root, so squaring both sides comes first
    { index: 2 },
    // S = p(1 + t), so p = S / (1 + t); S - pt still has p in it
    { index: 0 },
    // 3V = pi r^2 h, so r^2 = 3V / (pi h)
    { index: 3 },
    // 1/f = (a + b) / (ab), then turn both sides over
    { index: 1 },
  ],
  tries: [
    // 3b = 4a - 24; 2q = 30 - 5p
    [(a) => (4 * a - 24) / 3, (p) => (30 - 5 * p) / 2],
    // s^2 = A / 6; r^2 = S / (4 pi)
    [(A) => Math.sqrt(A / 6), (S) => Math.sqrt(S / (4 * Math.PI))],
    [
      // R + r = V / I, so R = V / I - r
      { index: 0 },
      // b - c = a / n, so b = a / n + c
      { index: 2 },
    ],
  ],
};

export default checks;
