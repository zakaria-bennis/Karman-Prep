import type { LessonChecks } from "./types";

const { PI } = Math;

// Solved blind from the questions alone.
const checks: LessonChecks = {
  quiz: [
    2 * (6 * 4 + 6 * 2 + 4 * 2),
    { index: 3 }, // 12 feet across is the diameter; the volume needs the radius
    { index: 0 }, // a pyramid holds a third of its prism: 360/3 = 120
    { text: "wrapping paper" }, // covering is surface area; the other three fill
    (4 ** 2 * 6 * 3) / 4 ** 2, // (1/3)(16)h = 16(6)
  ],
  tries: [
    [PI * 4 ** 2 * 5, PI * 5 ** 2 * 6],
    // r^2 = 3V / (pi h)
    [Math.sqrt((3 * 12) / 4), Math.sqrt((3 * 36) / 3)],
    // two circles and the side
    [2 * PI * 6 ** 2 + 2 * PI * 6 * 4, 2 * PI * 3 ** 2 + 2 * PI * 3 * 8],
  ],
};

export default checks;
