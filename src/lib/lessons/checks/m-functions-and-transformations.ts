import type { LessonChecks } from "./types";
const fm = (x: number) => x ** 2 + 4 * x;
const fq = (x: number) => x ** 2 - 4 * x;

const checks: LessonChecks = {
  quiz: [
    [2 + 4, 5 - 1],
    { text: "Find $f(1)$, then use the result as the input for $g$" },
    fm(-3),
    { text: "Left 5" },
    fq(5 - 2) + 3,
  ],
  // check-ins, worked out blind from the questions alone: [check-in, twin] per example
  tries: [
    [((x: number) => x ** 2 + 1)(3 * 2 - 2), ((x: number) => x ** 2 - 5)(1 + 4)],
    // f(x + h) + k moves the vertex h left and k up
    [
      [2 - 4, -1 + 3],
      [-3 + 2, 5 - 4],
    ],
  ],
};

export default checks;
