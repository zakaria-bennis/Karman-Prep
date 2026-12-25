/**
 * Which of a guide's wrong answers did the student enter? 7.75 is the slip written for 31/4, a decimal cut
 * to the answer box is the fraction it stands for, and 6.238 is the slip a guide rounds to 6.24.
 */
import { isSatShortenedDecimal, parseNumericAnswer } from "@/lib/numeric-answer";

/** Is the entry, which fills the answer box, the same number as a slip the guide rounds: 6.238 for 6.24? */
function fillsOut(entry: string, slip: string): boolean {
  const places = /^-?\d*\.(\d{2,})$/.exec(slip)?.[1].length;
  const minus = entry.startsWith("-");
  if (!places || minus !== slip.startsWith("-") || entry.length < (minus ? 6 : 5)) return false;
  if (!/^-?\d*\.\d+$/.test(entry) || entry.split(".")[1].length <= places) return false;
  const unit = 10 ** -places;
  const more = Math.abs(Number(entry)) - Math.abs(Number(slip));
  return Math.abs(more) <= unit / 2 + 1e-9 || (more > 0 && more < unit - 1e-9);
}

/** The slip a typed answer stands for, by its name in the guide, or undefined. */
export function slipNamed(slips: string[], answer: string): string | undefined {
  const typed = parseNumericAnswer(answer);
  if (typed === null) return undefined;
  const same = (slip: string) => {
    const value = parseNumericAnswer(slip);
    return (
      value !== null && (Math.abs(value - typed) < 1e-9 || isSatShortenedDecimal(answer, slip))
    );
  };
  return slips.find(same) ?? slips.find((slip) => fillsOut(answer.trim(), slip));
}
