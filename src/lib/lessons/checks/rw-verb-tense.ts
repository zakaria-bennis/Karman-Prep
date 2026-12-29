import type { LessonChecks } from "./types";

// Solved blind by a second reader: the time words in the passage set the tense.
const checks: LessonChecks = {
  // "If the test goes well ... next spring": will expand
  quiz: [
    { index: 3 }, // "By the time the firefighters arrived": earlier past, had moved
    { index: 0 }, // first find the time words, before and 1937
    { index: 2 }, // stands is the skeleton now; "last Saturday" puts the visit in the past
    { index: 1 }, // "Since the new factory opened": present perfect, has grown
    { index: 2 }, // rested for 300 years "before the team's discovery" in 2019 (past): had rested
  ],
  // check-ins, solved blind: [check-in, twin] per example
  tries: [
    [{ index: 2 }, { index: 0 }],
    [{ index: 0 }, { index: 1 }], // had left, had knocked: before she saw, before they found
    [{ index: 3 }, { index: 0 }], // crack, leaves: always true
  ],
};

export default checks;
