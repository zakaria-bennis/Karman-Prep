import type { LessonChecks } from "./types";

// Solved blind from the questions alone.
const checks: LessonChecks = {
  quiz: [
    { text: "4{,}500" }, // 2015 is t = 0, and 1.02^0 = 1
    [0, 4 * 5 ** (0 + 1)],
    40, // 250(0.6)^x is always above 0 and gets as close to 0 as you like
    { index: 3 }, // f(1) = 50(1.2) = 60, the number in front of 60(1.2)^(x - 1)
    12 * Math.sqrt(108 / 12) ** 3, // a^2 = 9, so a = 3
  ],
  tries: [
    [7 * 2 ** 3 - 5, 4 * 3 ** 2 + 6],
    [
      [0, 5 * 3 ** 0 - 8],
      [0, 2 * 6 ** 0 + 9],
    ],
    [Math.log((106 - 10) / 3) / Math.log(2), Math.log((200 + 50) / 2) / Math.log(5)],
  ],
};

export default checks;
