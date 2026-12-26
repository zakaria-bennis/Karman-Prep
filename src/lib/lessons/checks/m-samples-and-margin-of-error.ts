import type { LessonChecks } from "./types";

// Solved blind from the questions alone.
const checks: LessonChecks = {
  quiz: [
    { index: 2 }, // 7.1 plus or minus 0.3, for the school the sample came from
    { index: 0 }, // the largest random sample of the whole city
    ((38 + 5) / 100) * 20000, // the top of the range, for the whole county
    { index: 3 }, // a survey assigns nothing, so it shows a link and not a cause
    { index: 2 }, // random choice reaches the company's employees; random assignment shows a cause
  ],
  tries: [
    // 40 plus or minus 3, for Elm Town; 65 plus or minus 5, for Lake High School
    [{ index: 2 }, { index: 0 }],
    [0.12 * 2500, 0.35 * 6000],
    // random assignment shows a cause; volunteers limit it to people like them
    [{ index: 3 }, { index: 1 }],
  ],
};

export default checks;
