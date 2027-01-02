// The charge line of the trial offer (words.ts), with its day kept whole: "January" and "4" never stand on two lines.
import * as words from "./words";

const whole = (line: string) => line.replace(/\b([A-Z][a-z]+) (\d{1,2})\b/g, "$1\u00a0$2");

export const chargeLine = (...of: Parameters<typeof words.chargeLine>) =>
  whole(words.chargeLine(...of));

export const payLine = (...of: Parameters<typeof words.payLine>) => whole(words.payLine(...of));
