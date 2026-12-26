import type { LessonChecks } from "./types";

// Solved blind by a second reader: find the noun the pronoun stands for, then match its number.
const checks: LessonChecks = {
  // the kelp keeps the otters (plural) from drifting: them
  quiz: [
    { index: 1 }, // "the team of engineers": subject is team, one group, so its
    { index: 2 }, // the antecedent is the noun that did the sending, the rovers
    { index: 3 }, // the club is one group, so it, not they
    { index: 0 }, // "the geese ... flapped ___ wings": subject geese is plural, so their
    { index: 2 }, // "each polyp ... ___ soft body": one polyp owns it, so its
  ],
  // check-ins, solved blind: [check-in, twin] per example
  tries: [
    [{ index: 3 }, { index: 0 }],
    [{ index: 1 }, { index: 2 }],
  ],
};

export default checks;
