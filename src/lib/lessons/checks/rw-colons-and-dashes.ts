import type { LessonChecks } from "./types";

// Solved blind by a second reader: a colon or dash only after a full sentence, never after a verb or
// "such as".
const checks: LessonChecks = {
  quiz: [
    // "are" needs its list right away: no mark after the verb
    { index: 2 },
    // a colon needs a full sentence before it
    { index: 0 },
    // a colon cannot follow "such as"
    { index: 3 },
    // a single dash can introduce an explanation after a full sentence, like a colon
    { index: 1 },
    // "must complete the following" is complete, then the list: a colon
    { index: 0 },
  ],
  // check-ins, solved blind: [check-in, twin] per example
  tries: [
    [{ index: 3 }, { index: 0 }],
    [{ index: 2 }, { index: 0 }],
  ],
};

export default checks;
