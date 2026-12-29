import type { LessonChecks } from "./types";

// Solved blind by a second reader: split the claim into its parts; the quotation must show every part.
const checks: LessonChecks = {
  // "gave his last coat" (generous) + "hunting for keys... in his hand" (forgetful)
  quiz: [
    { index: 1 }, // "how you dazzle me" (amazed) + "shrink me to a grain of sand" (small); the speaker, not a sister
    { index: 2 }, // two-part claim: split into hardworking and lonely first
    { index: 0 }, // trembling legs show only the nervous half, not calm once the race begins
    { index: 3 }, // "Which quotation... most effectively illustrates the claim" is this question type
    { index: 2 }, // "In June the days stretched empty and slow" (dull) + "by August... could not bear to lose" (treasure)
  ],
  // check-ins, solved blind: [check-in, twin] per example
  tries: [
    [{ index: 2 }, { index: 1 }],
    [{ index: 1 }, { index: 3 }],
    [{ index: 1 }, { index: 3 }], // garden over teachers at waiting; on foot over riding
  ],
};

export default checks;
