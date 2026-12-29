import type { LessonChecks } from "./types";

// Solved blind by a second reader: the meaning and the charge the blank needs, then the hard word.
const checks: LessonChecks = {
  quiz: [
    // eight customers, all employees: weak evidence
    { index: 3 },
    // predict a plain word such as boldness and note the blank is positive
    { index: 0 },
    // family "admires" him: stingy is an insult, frugal fits
    { index: 2 },
    // charge plus crossing out applies when the choices are hard words
    { index: 1 },
    // "plain, careful terms", "dull precision": prosaic
    { index: 0 },
  ],
  // check-ins, solved blind: [check-in, twin] per example
  tries: [
    [{ index: 1 }, { index: 0 }],
    [{ index: 2 }, { index: 1 }],
    [{ index: 2 }, { index: 0 }],
  ],
};

export default checks;
