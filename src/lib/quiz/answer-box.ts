/* What the typed-answer box keeps (NumericEntry.tsx), apart from the component so scripts and tests
 * can use the same rule. */

/** The most the box ever holds (a negative answer). */
export const MOST = 6;

/** The SAT's own box: 5 characters, or 6 when the answer starts with a minus (Bluebook). Every live
 *  typed answer in the bank can be typed in it and grades correct (scripts/exams/typed-keys-fit.ts,
 *  2026-12-07); a longer decimal is entered shortened, which grading accepts (isSatShortenedDecimal). */
export const answerLimit = (text: string) => (text.startsWith("-") ? 6 : 5);

/** Only what an answer can be made of: digits, a point, a fraction bar and a minus (an SAT answer
 *  can be negative), up to the SAT's limit. Anything else typed or pasted is dropped. */
export const cleanAnswer = (text: string) => {
  const kept = text.replace(/−/g, "-").replace(/[^0-9./-]/g, "");
  return kept.slice(0, answerLimit(kept));
};
