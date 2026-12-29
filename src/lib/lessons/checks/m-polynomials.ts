import type { LessonChecks } from "./types";
const q0 = (x: number) => x ** 3 + 2 * x ** 2 - 5 * x - 6;
// The root r (from the listed factors x - r) where p is zero.
const rootOf = (p: (x: number) => number, rs: number[]) => rs.find((r) => p(r) === 0)!;
const r0 = rootOf(q0, [3, 1, -2, -3]);

const checks: LessonChecks = {
  quiz: [
    (x) => x - r0,
    { text: "Find $p(-1)$" },
    { text: "The zero 3 gives the factor $(x - 3)$" },
    (x) => (x - 2) ** 2 * (x + 1),
    // p(2) = 8 + 4k + 10 - 6 = 0
    -(8 + 10 - 6) / 4,
  ],
  // check-ins, worked out blind from the questions alone: [check-in, twin] per example
  tries: [
    // the remainder theorem: the remainder on dividing by x - c is p(c)
    [
      ((x: number) => x ** 3 - 2 * x ** 2 - 4 * x + 6)(3),
      ((x: number) => 2 * x ** 3 + 3 * x ** 2 - x + 4)(-2),
    ],
    // x - c is a factor when p(c) = 0; the choices' roots, in order
    [
      { index: [-4, 1, 3, 4].findIndex((c) => c ** 3 - 13 * c - 12 === 0) },
      { index: [5, -5, -2, -3].findIndex((c) => c ** 3 - 19 * c + 30 === 0) },
    ],
    // each factor set to 0, then the solutions added
    [6 + 12 / 3 + -2, -5 + 14 / 2 + 1],
  ],
};

export default checks;
