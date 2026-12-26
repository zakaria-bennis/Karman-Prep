import type { LessonChecks } from "./types";

// Solved blind by a second reader: the conclusion that stays inside what the study measured.
const checks: LessonChecks = {
  quiz: [
    // 30 young honeybees in a maze: "may help young honeybees find food in a maze"
    { index: 3 },
    // first note what was measured, in whom, and the second difference (newer screens)
    { index: 0 },
    // music and grades only went together: cause from a link
    { index: 2 },
    // reporting what a study found and saying what it means is the inferring task
    { index: 1 },
    // logged patches were also near roads, so logging and noise cannot be separated
    { index: 3 },
  ],
  // check-ins, solved blind: [check-in, twin] per example
  tries: [
    [{ index: 1 }, { index: 3 }],
    [{ index: 2 }, { index: 0 }],
  ],
};

export default checks;
