import type { LessonChecks } from "./types";

// Solved blind from the questions alone.
const checks: LessonChecks = {
  quiz: [
    // V(0) = 900: the gallons at the moment the pump is turned on
    { index: 1 },
    // 4 dollars a poster times n posters; the 35 is the setup fee
    (n) => 4 * n,
    // 2.4 is the slope: inches gained per year after the tenth birthday
    { index: 0 },
    // the input 3 is hours after the hotel, the output 124 is miles from home (186 miles were driven)
    { index: 2 },
    // 100 messages add 0.05(100) = 5 dollars; 20 messages add only 1
    { index: 1 },
  ],
  tries: [
    [
      // slope: 3 inches more each week
      { index: 2 },
      // the budget falls 40 dollars each day
      { index: 0 },
    ],
    [
      // 25 dollars a class times y adult classes: the sales from adult classes
      { index: 1 },
      // 6 pounds a crate times a small crates: the weight of all the small crates
      { index: 3 },
    ],
  ],
};

export default checks;
