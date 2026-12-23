/** The day College Board gives each SAT's scores to students, by test day. From its "Score Release Dates" page
 *  and the 2026-27 calendar (read 2026-12-23). A test day that is not here is never guessed: the email about
 *  scores is simply not sent. Add each new school year's when College Board lists them. */
export const SCORES_OUT: Readonly<Record<string, string>> = {
  "2027-03-06": "2027-03-19",
  "2027-05-01": "2027-05-14",
  "2027-06-05": "2027-06-21",
};
