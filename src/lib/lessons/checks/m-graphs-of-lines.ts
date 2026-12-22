import type { LessonChecks } from "./types";

// Solved blind by a second writer.
const checks: LessonChecks = {
  quiz: [
    // y - 4 = 3(x + 2)
    (x) => 3 * (x + 2) + 4,
    { text: "Set $y = 0$ and solve for $x$." },
    // 5y = -2x + 10 gives y = -2/5 x + 2
    { text: "before getting $y$ alone" },
    // y = 0: x = 6 only for x + 2y = 6 (2x + y = 6 gives 3; y = x + 6 gives -6; y = 6x gives 0)
    { text: "x + 2y = 6" },
    // x/5 + y/(-3) = 1, times 15
    { text: "3x - 5y = 15" },
  ],
  // check-ins, worked out blind from the questions alone: [check-in, twin] per example
  tries: [
    [
      [24 / 3, 0],
      [30 / 2, 0],
    ],
    // point-slope: y = m(x - x1) + y1
    [(x: number) => 3 * (x - 2) - 1, (x: number) => -4 * (x + 1) + 6],
  ],
};

export default checks;
