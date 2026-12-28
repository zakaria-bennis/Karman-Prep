import type { LessonChecks } from "./types";

const disc = (a: number, b: number, c: number) => b ** 2 - 4 * a * c;
/** The answer to "how many real solutions", from the discriminant. */
const count = (d: number) => ({
  text: d < 0 ? "No real" : d === 0 ? "Exactly one" : "Exactly two",
});

// Solved blind from the questions alone.
const checks: LessonChecks = {
  quiz: [
    { index: [disc(1, 6, 9), disc(1, 6, -9), disc(1, 0, 9), disc(1, 0, -9)].indexOf(0) },
    9, // a level line meets the parabola once only at its vertex (4, 9)
    Math.sqrt(4 * 16), // k^2 - 64 = 0 and k is positive
    { index: 2 }, // the discriminant b^2 - 4ac is 0, with b = 14 and c = 7
    Math.sqrt(4 * 3 * 12) - 1, // b^2 < 144, so b < 12, and b is an integer
  ],
  tries: [
    [count(disc(3, 2, 4)), count(disc(9, -6, 1))],
    // b^2 = 4ac, so c = b^2 / 4a
    [30 ** 2 / (4 * 5), 24 ** 2 / (4 * 2)],
    // x^2 + 6x + (1 - k) = 0 and x^2 - 6x + (6 - k) = 0, each with discriminant 0
    [1 - 6 ** 2 / 4, 6 - 6 ** 2 / 4],
  ],
};

export default checks;
