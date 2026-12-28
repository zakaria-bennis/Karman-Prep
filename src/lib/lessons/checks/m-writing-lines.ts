import type { LessonChecks } from "./types";

// Solved blind from the questions alone.

/** The line through two points, as a function of x. */
const through =
  ([x1, y1]: [number, number], [x2, y2]: [number, number]) =>
  (x: number) =>
    y1 + ((y2 - y1) / (x2 - x1)) * (x - x1);

const checks: LessonChecks = {
  quiz: [
    through([0, 6], [4, 14]),
    // the line passes (5, 2), so b = 2 - 3(5) = -13; 2 is the value at x = 5, not at x = 0
    { index: 0 },
    // slope (7000 - 5200) / (10 - 4) = 300, and 5200 - 300(4) = 4000 people at the founding
    { text: "300t + 4{,}000" },
    // 2(3) + 4c = 26
    (26 - 2 * 3) / 4,
    // slope (3 - 11) / (1 + 3) = -2, then x where y = -9
    1 + (-9 - 3) / ((3 - 11) / (1 - -3)),
  ],
  tries: [
    [through([2, 5], [6, 17]), through([3, 14], [8, 4])],
    // point and slope: y = y1 + m(x - x1)
    [(x) => -2 - 4 * (x - 3), (x) => 4 + 5 * (x + 2)],
    [through([2, 31], [5, 19])(11), through([1, 8], [3, 18])(9)],
  ],
};

export default checks;
