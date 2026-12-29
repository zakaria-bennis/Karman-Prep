import type { LessonChecks } from "./types";

// Solved blind from the questions alone.

/** Two kinds of item, `total` in all, worth `sum` at values a and b each: how many are of kind a. */
const countOfA = (total: number, sum: number, a: number, b: number) => (sum - b * total) / (a - b);

const checks: LessonChecks = {
  quiz: [
    // the cats are the larger group: c = 3d (39 cats, 13 dogs)
    { index: 2 },
    // members add to 45, dollars add to 1,200 (25 Basic, 20 Plus)
    { index: 3 },
    // x has the value 2 points, so x = 20 counts two-point shots; the three-point count is y = 10
    { index: 1 },
    countOfA(30, 96, 4, 2.5),
    // muffins minus pies: 52 - 12
    countOfA(64, 300, 3, 12) - countOfA(64, 300, 12, 3),
  ],
  tries: [
    [countOfA(120, 840, 5, 8), countOfA(50, 620, 10, 15)],
    [
      // 4 wheels a car, 2 a motorcycle (48 cars, 14 motorcycles)
      { index: 2 },
      // 2 dollars a ruler, 15 a calculator (27 rulers, 9 calculators)
      { index: 0 },
    ],
    [
      // liters add to 40; salt adds to 25% of 40 (10 liters of the 10%, 30 of the 30%)
      { index: 1 },
      // pounds add to 50; corn adds to 30% of 50 (20 pounds of the 15%, 30 of the 40%)
      { index: 2 },
    ],
  ],
};

export default checks;
