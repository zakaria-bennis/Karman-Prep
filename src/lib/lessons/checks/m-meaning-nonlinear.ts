import type { LessonChecks } from "./types";

// Solved blind from the questions alone.
const checks: LessonChecks = {
  quiz: [
    { index: 3 }, // T(10) = 140: the input is minutes, the output is degrees
    (1.08 - 1) * 100,
    { index: 2 }, // the input 3 is 3 thousand flyers, the output 5 is 5 hundred dollars
    { index: 0 }, // h(0) = 10; the greatest height is h(4) = 18
    { index: 1 }, // V(3) = 26,000(0.512) = 13,312 is the value then, not the 12,688 lost
  ],
  tries: [
    // W(6) = 3(4)^2 = 48 gallons left; N(2) = 200(2.25) = 450 members in all (250 of them new)
    [{ index: 1 }, { index: 3 }],
    // p(22) = 0 dollars of profit; h(0) = 35 feet at noon
    [{ index: 0 }, { index: 2 }],
    // the vertex (3, 150) is the highest point; the vertex (25, 2,500) has the price as its input
    [{ index: 2 }, { index: 0 }],
  ],
};

export default checks;
