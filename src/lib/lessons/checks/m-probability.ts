import type { LessonChecks } from "./types";

const checks: LessonChecks = {
  quiz: [
    20 / (20 + 21),
    { text: "Find the total number of voters under 40." },
    // given a case: 36 of the 150 case users have cracked screens
    { text: "Sam flipped the condition" },
    // 10 junior chess players out of 10 + 21 chess players
    { text: "A chess player is chosen at random" },
    // not adults: 100 - 64 = 36 sparrows, 140 - 80 = 60 finches
    (100 - 64) / (100 - 64 + (140 - 80)),
  ],
  // check-ins, worked out blind from the questions alone: [check-in, twin] per example
  tries: [
    // given the condition, the probability is the cell over that row's or column's total
    [24 / (24 + 36), 30 / (18 + 30)],
    [20 / (20 + 28), 48 / (48 + 60)],
    [(1 - 0.45 - 0.35) * 200, (1 - 0.25 - 0.6) * 300],
  ],
};

export default checks;
