import type { LessonChecks } from "./types";

// Solved blind by a second reader: the clue in the text, then the word that matches it exactly.
const checks: LessonChecks = {
  quiz: [
    // expected 2,000, nearly 9,000 came: they guessed too low
    { index: 1 },
    // cover the choices and find the clue: although contrasts with serious
    { index: 3 },
    // "but" plus a few branches after the colon call for a word like minor
    { index: 0 },
    // "yet" sets the blank against steep and rocky
    { index: 2 },
    // "limited to a careful cleaning and a fresh coat of wax"
    { index: 1 },
  ],
  // check-ins, solved blind: [check-in, twin] per example
  tries: [
    [{ index: 2 }, { index: 0 }],
    [{ index: 1 }, { index: 3 }],
  ],
};

export default checks;
