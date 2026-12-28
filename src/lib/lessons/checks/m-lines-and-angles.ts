import type { LessonChecks } from "./types";

// Solved blind from the questions alone.
const checks: LessonChecks = {
  quiz: [
    90 - 37,
    4 * ((180 - 6 - 18) / 6) + 18, // the two angles add to 180, so x = 26
    11 - 6, // the third side must be longer than 5 and shorter than 17
    { index: 2 }, // (3x + 5) + (5x - 1) = 180 gives x = 22: 71 and 109
    3 * ((126 + 4 - 10) / 5) - 4, // the outside angle is A + B, so x = 24
  ],
  tries: [
    // equal acute angles: x = 20 and x = 12
    [4 * ((35 + 5) / 2) - 5, 5 * ((24 + 12) / 3) - 12],
    // the angles across from the equal sides match: x = 20 and x = 24
    [4 * ((180 - 2 * 10) / 8), 3 * ((180 - 12 - 2 * 24) / 5) + 12],
    [(5 - 2) * 180 - (100 + 110 + 120 + 95), (6 - 2) * 180 - (130 + 125 + 100 + 140 + 95)],
  ],
};

export default checks;
