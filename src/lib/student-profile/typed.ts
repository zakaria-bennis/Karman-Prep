// What a wrong typed answer most likely was: compared with the mistakes that are easy to make. Pure.
import { parseNumericAnswer } from "@/lib/numeric-answer";

export type TypedMistake =
  /** the sign is the other way round */
  | "sign"
  /** the fraction is upside down */
  | "flipped"
  /** double, or half */
  | "double"
  /** one more, or one less */
  | "off-by-one"
  /** a percent for a decimal, or a decimal point out of place */
  | "decimal"
  /** rounded too soon, or too far */
  | "rounded"
  /** 0, 1 or 2 with no working: a stab */
  | "stab";

/** Each in words, for whoever explains it. */
export const MISTAKE_WORDS: Readonly<Record<TypedMistake, string>> = {
  sign: "the sign is the other way round",
  flipped: "the fraction is upside down",
  double: "it is double the answer, or half of it",
  "off-by-one": "it is one more or one less than the answer",
  decimal: "a percent for a decimal, or the decimal point out of place",
  rounded: "rounded too soon, or too far",
  stab: "a quick guess",
};

const near = (a: number, b: number) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));

/** `keys`: every answer that is right. `quick`: typed with no time to work it out. */
export function typedMistake(
  given: string,
  keys: readonly string[],
  quick: boolean
): TypedMistake | undefined {
  const got = parseNumericAnswer(given);
  if (got === null) return undefined;
  // a guess is a guess whatever it happens to be close to
  if (quick && [0, 1, 2].includes(got)) return "stab";
  const values = keys.flatMap((k) => parseNumericAnswer(k) ?? []);
  const like = (is: (key: number) => boolean) => values.some(is);
  if (got !== 0 && like((k) => near(got, -k))) return "sign";
  if (got !== 0 && like((k) => k !== 0 && !near(Math.abs(k), 1) && near(got, 1 / k)))
    return "flipped";
  if (got !== 0 && like((k) => [10, 100, 1000].some((n) => near(got, k * n) || near(got * n, k))))
    return "decimal";
  if (got !== 0 && like((k) => near(got, 2 * k) || near(2 * got, k))) return "double";
  // the SAT takes a long decimal cut or rounded where the box ends, so this one stopped too early
  if (like((k) => !Number.isInteger(k) && Math.abs(got - k) <= Math.abs(k) * 0.02 + 1e-9))
    return "rounded";
  if (like((k) => Number.isInteger(k) && near(Math.abs(got - k), 1))) return "off-by-one";
  return undefined;
}
