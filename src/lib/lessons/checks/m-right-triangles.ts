import type { LessonChecks } from "./types";

const { PI } = Math;

const { sqrt } = Math;

// Right triangles: a^2 + b^2 = c^2, or the 30-60-90 and 45-45-90 side patterns.
const checks: LessonChecks = {
  quiz: [
    (10 / 2) * sqrt(3),
    { text: "Subtract the squares" },
    { text: "For a leg he should subtract" },
    { text: "two $45^\\circ$ angles" },
    10 * sqrt(26 ** 2 - 10 ** 2),
  ],
  // check-ins, worked out blind from the questions alone: [check-in, twin] per example
  tries: [
    [Math.sqrt(17 ** 2 - 8 ** 2), Math.sqrt(10 ** 2 - 6 ** 2)],
    // the side across from 60 degrees is the hypotenuse times sin 60
    [10 * Math.sin(PI / 3), 18 * Math.sin(PI / 3)],
    // side = height / sin 60, and the perimeter is three sides
    [3 * ((7 * sqrt(3)) / Math.sin(PI / 3)), 3 * ((4 * sqrt(3)) / Math.sin(PI / 3))],
  ],
};

export default checks;
