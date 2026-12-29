import type { LessonChecks } from "./types";

const checks: LessonChecks = {
  quiz: [
    54 / 1.2,
    { text: "multiplier: $1.2$ and $0.8$" },
    ((100 - 80) / 80) * 100,
    { text: "rose from 48 to 60" },
    45 / 0.6 / 1.25,
  ],
  // check-ins, worked out blind from the questions alone: [check-in, twin] per example
  tries: [
    [50 * 1.4 * 0.8, 60 * 0.75 * 1.2],
    [96 / (1 - 0.2), 150 / (1 - 0.25)],
    // a percent of a percent: multiply twice
    [800 * 0.35 * 0.25, 500 * 0.6 * 0.15],
  ],
};

export default checks;
