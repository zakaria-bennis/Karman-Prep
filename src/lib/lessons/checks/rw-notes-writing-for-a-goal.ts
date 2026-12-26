import type { LessonChecks } from "./types";

// Solved blind by a second reader: the goal's key words, then the choice whose main point meets them.
const checks: LessonChecks = {
  quiz: [
    // "generalization about seeds that travel by wind": D names the group, the others give cases
    { index: 3 },
    // the first step is to mark the goal's verb and its point
    { index: 1 },
    // the fast building sits in a "which" clause; the main clause is about the length
    { index: 2 },
    // "one example ... uses its light to hunt": the anglerfish lure draws prey
    { index: 0 },
    // "explain why ... frozen mountain": B gives the reason (frozen rock keeps seeds cold)
    { index: 1 },
  ],
  // check-ins, solved blind: [check-in, twin] per example
  tries: [
    [{ index: 3 }, { index: 0 }],
    [{ index: 2 }, { index: 3 }],
  ],
};

export default checks;
