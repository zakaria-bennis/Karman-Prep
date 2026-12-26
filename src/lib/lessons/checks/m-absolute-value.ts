import type { LessonChecks } from "./types";

// Solved blind from the questions alone.
const checks: LessonChecks = {
  quiz: [
    30 - 12, // x + 12 = 30 gives 18; x + 12 = -30 gives -42, not positive
    { text: "Subtract 7" }, // the bars must stand alone before the equation splits in two
    { index: 1 }, // the inside is 3 or -3, so x = 11 or x = 5
    -4, // one solution only when the bars equal 0: k + 4 = 0
    { index: 1 }, // x + 1 > 4 or x + 1 < -4, so x > 3 or x < -5
  ],
  tries: [
    [9 + 14 + (9 - 14), 4 + 10 + (4 - 10)],
    [4 * Math.abs(2 - 6) - 9, 5 * Math.abs(-1 - 3) + 2],
    // 3|x + 2| = -9 is impossible; 5|x - 1| = 0 has only x = 1
    [{ text: "Zero" }, { text: "Exactly one" }],
  ],
};

export default checks;
