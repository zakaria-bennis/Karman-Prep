import type { LessonChecks } from "./types";

// Solved blind from the questions alone.
const checks: LessonChecks = {
  quiz: [
    22 - 5 - 8, // DF matches AC
    { index: 1 }, // UV matches RS, so the factor is 6/9
    { index: 3 }, // the factor is 10/4 = 2.5, so EF = 17.5
    { index: 0 }, // two equal angles are enough
    (6 * 10) / 4, // CE matches CA, and DE matches AB
  ],
  tries: [
    [(9 * 10) / 6, (15 * 6) / 9],
    // the big triangle's side is the whole of AB, not DB
    [(6 * (5 + 10)) / 5, (5 * (2 + 6)) / 2],
    // the angle must sit between the two known sides
    [{ text: "$PR$ and $XZ$" }, { text: "$AB$ and $DE$" }],
  ],
};

export default checks;
