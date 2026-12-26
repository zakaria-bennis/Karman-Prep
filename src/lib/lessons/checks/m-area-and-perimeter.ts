import type { LessonChecks } from "./types";

const { PI } = Math;

// Solved blind from the questions alone.
const checks: LessonChecks = {
  quiz: [
    15 + 11 + 6 + 5 + (15 - 6) + (11 - 5), // the two unnamed walls are 9 and 6
    { index: 0 }, // the 6-meter sides are inside the shape, not on its edge
    { index: 2 }, // 10 + 4 + 10 and a half circle of radius 2: 24 + 2pi
    { text: "carpet" }, // covering is area; the other three go around
    18 + 10 + (18 - 4) + (10 - 4) + 4 + 4, // the cut swaps two 4s for two 4s
  ],
  tries: [
    [12 * 7 + (PI * (12 / 2) ** 2) / 2, 4 * 9 + (PI * (4 / 2) ** 2) / 2],
    [10 + 8 + 4 + 3 + (10 - 4) + (8 - 3), 14 + 10 + 6 + 5 + (14 - 6) + (10 - 5)],
  ],
};

export default checks;
