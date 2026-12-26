import type { LessonChecks } from "./types";

// Solved blind from the questions alone. Areas scale by the square of the length factor, volumes by
// its cube.
const checks: LessonChecks = {
  quiz: [
    3 ** 2,
    5 * Math.sqrt(64),
    { text: "take the cube root" }, // 135/40 = 1.5^3, so the heights have the ratio 1.5
    { index: 0 }, // the radius doubles, so the volume is 2^3 = 8 times as large
    24 * (9 / 6) ** 2, // triangle EDC is similar to triangle ABC, with CE matching CA
  ],
  tries: [
    [35 * 4 ** 2, 12 * 5 ** 2],
    [16 * Math.sqrt(450 / 72) ** 3, 16 * Math.sqrt(360 / 40) ** 3],
  ],
};

export default checks;
