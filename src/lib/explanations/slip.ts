/**
 * Which of a guide's wrong answers did the student enter? 7.75 is the slip written for 31/4, a decimal cut
 * to the answer box is the fraction it stands for, 6.238 is the slip a guide rounds to 6.24, and 12.45 is
 * 12.459 cut by the box, which a guide rounds up to 12.46.
 */
import { isSatShortenedDecimal, parseNumericAnswer } from "@/lib/numeric-answer";

/** Is the entry, which fills the answer box, the same number as a slip the guide rounds: 6.238 or, cut by the box
 *  where the guide rounds up, 12.45 for 12.46? */
function fillsOut(entry: string, slip: string): boolean {
  // one decimal is all that the box has room for after three digits: 175.8 for 175.862, which a guide rounds to 175.9
  const places = /^-?(?:\d*\.(?=\d{2})|\d{3}\.)(\d+)$/.exec(slip)?.[1].length;
  const minus = entry.startsWith("-");
  // to the nearest tenth, 77.78 is the slip a guide writes as 77.8; after a single digit a tenth is too rough for that
  const tenth = /^-?\d{2}\.\d$/.test(slip);
  if (minus !== slip.startsWith("-") || entry.length < (minus ? 6 : 5)) return false;
  if (!/^-?\d*\.\d+$/.test(entry)) return false;
  if (tenth) return Math.abs(Number(entry) - Number(slip)) <= 0.05 + 1e-9;
  if (!places || entry.split(".")[1].length < places) return false;
  const unit = 10 ** -places;
  const more = Math.abs(Number(entry)) - Math.abs(Number(slip));
  if (entry.split(".")[1].length === places) return Math.abs(more + unit) < 1e-9;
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
