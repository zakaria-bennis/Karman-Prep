/*
 * The three lines about the guarantee's starting score, proposed 2026-12-08 and waiting for the
 * founder's word (he decides from pictures). Kept in one place until he answers.
 */

/** The Guarantee page's step while there is no official start (N1). */
export const START_STEP = "Starts with the placement exam or an SAT score report";

/** The top line of the parent's Home while there is no official start and nothing in review (N2). */
export const startMissingLine = (firstName: string) =>
  `${firstName} has not taken the placement exam yet`;

/** The Guarantee page's Status card while a sent score report waits for review: the founder's words
 *  (2026-12-08), with the student's name for a parent; no mention of a tutor. */
export const startReviewLine = (firstName: string) =>
  `${firstName}'s score report is in review. This will update once it has been reviewed.`;

/** The Status card while the start is in review for any other reason: the placement exam finished
 *  with no start saved yet, or an admin voided the start with nothing in its place. The family sent
 *  no report, so the report sentence would be false. Proposed 2026-12-09, waiting for the founder. */
export const startReviewOtherLine = (firstName: string) =>
  `${firstName}'s starting score is in review. This will update once it has been reviewed.`;

/** The Status card in review, by why: the founder's report sentence only for a report sent. */
export const startReviewLineFor = (
  why: "report" | "placement" | "voided" | null,
  firstName: string
) => (why === "report" ? startReviewLine(firstName) : startReviewOtherLine(firstName));

/** The Requirements row's value while a sent score report waits for our check. */
export const START_IN_REVIEW = "In review";

/** The start could not be read. Not new words: the student portal's own sentence for a failed read
 *  (SettingsPeople.tsx, SettingsScholarship.tsx). */
export const START_UNREAD = "This didn't load. Try again in a moment.";
