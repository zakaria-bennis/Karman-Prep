import type { LessonChecks } from "./types";

// Solved blind from the questions alone. Figures: y = -(x - 2)^2 + 5, y = (x + 1)^2 - 3, y = 2(2)^x
// and y = 8(0.5)^x.
const checks: LessonChecks = {
  quiz: [
    { text: "f(5) = 0" }, // an x-intercept (5, 0) means input 5, output 0
    { text: "Left 5" }, // f(x + 5) reaches each output 5 sooner
    [2 + 4, 5 - 1], // right 4, down 1
    (x) => 3 / (x + 2) ** 2 + 4 - 6,
    10 - 6 - 2 ** 0, // f(0) + 6 = 10
  ],
  tries: [
    [-1 * (3 - 2) ** 2 + 5, (1 + 1) ** 2 - 3],
    [Math.log(8 / 2) / Math.log(2), Math.log(1 / 8) / Math.log(0.5)],
    [
      [2 - 4, -1 + 3],
      [-3 + 2, 5 - 4],
    ],
  ],
};

export default checks;
