import type { LessonChecks } from "./types";

// Solved blind by a second writer.
const checks: LessonChecks = {
  quiz: [
    // left side 8x - 4 + 3 = 8x - 1; constants -1 and 9 differ, so k matches the x term
    4 * 2,
    { text: "Distribute the 2 and combine" },
    { text: "every $x$ works, so there are infinitely many solutions" },
    // 4x + 4 = x + 4: different x terms, so one solution (x = 0)
    { text: "4(x + 1) = x + 4" },
    // 3a + 5 = 11 gives a = 2, then b = -2a
    -2 * ((11 - 5) / 3),
  ],
  // check-ins, worked out blind from the questions alone: [check-in, twin] per example
  tries: [
    // 6x + 2 = 6x + 5: same slope, different constants, so no solution;
    // 3x + 8 = 3x + 8: the same line, so every x works
    [{ text: "zero" }, { text: "infinitely" }],
    // no solution: the x terms match and the constants differ
    [4 + 2, 3 * 2 - 1],
  ],
};

export default checks;
