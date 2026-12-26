import type { LessonChecks } from "./types";

// Solved blind by a second reader: what the whole text sets out to do, then the choice that names it.
const checks: LessonChecks = {
  quiz: [
    // "dreaded" the test, then "grinning": fear giving way to joy
    { index: 3 },
    // the turn at "However" and the closing sentence carry the purpose
    { index: 0 },
    // the telescopes are one detail of a text about the library lending more than books
    { index: 2 },
    // every sentence builds to how the catfish finds food it cannot see
    { index: 1 },
    // "Cheap books mattered, but only once people had been taught": the common account leaves out schools
    { index: 2 },
  ],
  // check-ins, solved blind: [check-in, twin] per example
  tries: [
    [{ index: 2 }, { index: 0 }],
    [{ index: 3 }, { index: 0 }],
  ],
};

export default checks;
