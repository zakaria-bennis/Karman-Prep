import type { LessonChecks } from "./types";

// Solved blind by a second reader: each sentence's job in order, then the choice that names them.
const checks: LessonChecks = {
  quiz: [
    // belief (no soap), then "Yet" and "even" give two points against it
    { index: 3 },
    // label each sentence's job first: old way, change, result
    { index: 1 },
    // the later experiments go against the sound-only idea
    { index: 0 },
    // "overall structure of the text" is the whole-text order question
    { index: 2 },
    // one measure, a survey "however" shows its limits, planners' revised view
    { index: 1 },
  ],
  // check-ins, solved blind: [check-in, twin] per example
  tries: [
    [{ index: 1 }, { index: 3 }],
    [{ index: 2 }, { index: 0 }],
  ],
};

export default checks;
