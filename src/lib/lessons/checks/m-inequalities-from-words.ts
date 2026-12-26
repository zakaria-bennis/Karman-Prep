import type { LessonChecks } from "./types";

// Solved blind from the questions alone.
const checks: LessonChecks = {
  quiz: [
    // the 17 on board plus p more is at most 52
    { index: 2 },
    // at least 30 items; 500 grams a loaf and 60 a roll, at most 9,000 grams
    { index: 3 },
    // 170 + 40n <= 1500, n <= 33.25, whole boxes only
    Math.floor((1500 - 170) / 40),
    // 85 + 22w >= 340, w >= 11.6, so 12 whole weeks
    Math.ceil((340 - 85) / 22),
    // 12a + 7(30 - a) <= 308, a <= 19.6
    Math.floor((308 - 7 * 30) / (12 - 7)),
  ],
  tries: [
    [
      // 1,200 done plus 450 a day is at least 3,000
      { index: 1 },
      // 18 used plus 2.5 a video is at most 64
      { index: 3 },
    ],
    [
      // hours at most 15; 14 a babysitting hour and 20 a tutoring hour, at least 240
      { index: 0 },
      // items at least 40; 9 a hat and 12 a scarf, at most 420
      { index: 2 },
    ],
    // 8.5n + 12 <= 75, round down; 140 + 14n >= 500, round up
    [Math.floor((75 - 12) / 8.5), Math.ceil((500 - 140) / 14)],
  ],
};

export default checks;
