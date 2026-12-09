/*
 * The three lines about the guarantee's starting score, proposed 2026-12-08 and waiting for the
 * founder's word (he decides from pictures). Kept in one place until he answers.
 */

/** The Guarantee page's step while there is no official start (N1). */
export const START_STEP = "Starts with the placement exam or an SAT score report";

/** The top line of the parent's Home while there is no official start and nothing in review (N2). */
export const startMissingLine = (firstName: string) =>
  `${firstName} has not taken the placement exam yet`;

/** The Requirements row's value while a sent score report waits for our check. */
export const START_IN_REVIEW = "In review";
