/*
 * When Private hours run low: the line on the parent's Home and the email that says it (mail/runs/parent.ts)
 * start at the same number and say it in the same words.
 */
export const LOW_HOURS = 2;

/** "no hours", "1 hour", "1.5 hours". */
export function hoursWords(left: number): string {
  const n = Math.round(left * 10) / 10;
  return n <= 0 ? "no hours" : n === 1 ? "1 hour" : `${n} hours`;
}
