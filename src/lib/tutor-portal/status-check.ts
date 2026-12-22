// Whether a summary a model wrote may go in front of a tutor (./status-ai.ts): the status's shape, and no
// score, percent or count that the facts and the notes do not hold. Pure, tested (status-check.test.ts).

/** Numbers that belong to the mathematics being taught, not to the student: 100 as a starting value, 180 or
 *  360 degrees, 1.12 as a multiplier. */
const TAUGHT = new Set(["0", "1", "2", "3", "30", "45", "60", "90", "100", "180", "360"]);

const numbers = (text: string) => text.match(/\d+(?:\.\d+)?/g) ?? [];

export function holds(summary: string, known: string): boolean {
  const paragraphs = summary.split(/\n\s*\n/).filter((p) => p.trim());
  const words = summary.split(/\s+/).length;
  if (paragraphs.length < 2 || paragraphs.length > 5) return false;
  if (words < 90 || words > 340) return false;
  // a heading, a bullet or a sign-off is not a summary
  if (/^(#|[-*•]\s|Session |Next Steps|Best regards|Dear |Hi )/m.test(summary)) return false;
  const have = new Set(numbers(known));
  return numbers(summary).every((n) => have.has(n) || TAUGHT.has(n) || /^[01]\.\d+$/.test(n));
}
