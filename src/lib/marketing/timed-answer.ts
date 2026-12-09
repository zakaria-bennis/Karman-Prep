// An answer that holds until a moment, and the pick among several. No imports on purpose: the home page's
// question clouds pick in the browser, and must not ship the site's words or facts with them.

/** One answer and the instant it stops being true (an ISO time; null: it stays true). */
export interface TimedAnswer {
  until: string | null;
  text: string;
}

/** The answer that is true at `now` (milliseconds): compared as absolute instants, so the visitor's own
 *  time zone cannot matter, only a wrong device clock. */
export function answerAt(answers: readonly TimedAnswer[], now: number): string {
  const hit = answers.find((a) => a.until === null || now < Date.parse(a.until)) ?? answers.at(-1);
  return hit?.text ?? "";
}
