import type { LessonChecks } from "./types";

const { PI } = Math;

const checks: LessonChecks = {
  quiz: [
    15 + 11 + 6 + 5 + (15 - 6) + (11 - 5),
    { text: "List the outside edges" },
    // 10 + 10 + 4 + half of 2 * pi * 2: the covered 4 cm side is not on the outside
    { text: "Lena counted the side the half circle covers" },
    { text: "How much carpet is needed to cover a rectangular floor?" },
    // a corner square cut keeps the outline's length: 2 * (18 + 10)
    18 + 10 + (18 - 4) + 4 + 4 + (10 - 4),
  ],
  // check-ins, worked out blind from the questions alone: [check-in, twin] per example
  tries: [
    // rectangle plus half a circle on its top side; an L's fence equals its bounding rectangle's
    [12 * 7 + (PI * 6 ** 2) / 2, 4 * 9 + (PI * 2 ** 2) / 2],
    [2 * (10 + 8), 2 * (14 + 10)],
  ],
};

export default checks;
