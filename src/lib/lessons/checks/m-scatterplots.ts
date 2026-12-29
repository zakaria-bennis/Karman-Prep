import type { LessonChecks } from "./types";

const checks: LessonChecks = {
  quiz: [
    64 - (3 * 30 - 20),
    { text: "Put 6 in for x to find the predicted price" },
    // predicted 2.5 * 8 + 10 = 30, actual 34, so the residual is 34 - 30 = 4
    { text: "Maya subtracted in the wrong order" },
    // 25 years sits inside the data's 5 to 40 years
    { text: "About how tall is a 25-year-old tree likely to be?" },
    0.03 * 400 + 1.2 - (0.03 * 250 + 1.2),
  ],
  // check-ins, worked out blind from the questions alone: [check-in, twin] per example
  tries: [
    [3 * 7.5 + 20, 4 * 5.5 + 10],
    // residual = actual minus predicted
    [21 - (-2 * 6 + 30), 75 - (8 * 4 + 50)],
    // slope = change in y over change in x, from the two points on the line
    [(12 - 24) / (6 - 2), (15 - 7) / (5 - 1)],
  ],
};

export default checks;
