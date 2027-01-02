/* What the typed-answer box keeps and what it says (NumericEntry.tsx), apart from the component so
 * scripts and tests can use the same rule. The box never throws anything away in silence: a student who
 * has the answer must not lose the point to the way it was typed (founder, Dec 25, 2026). Nothing it
 * says tells whether the answer is right. */
import {
  cutByBox,
  decimalFits,
  isSatShortenedDecimal,
  nearAnswer,
  parseExactAnswer,
  parseNumericAnswer,
  waysToType,
} from "@/lib/numeric-answer";

/** The id of the box a typed answer goes in. */
export const ANSWER_BOX_ID = "quiz-numeric-answer";

/** The SAT's own box: 5 characters, or 6 when the answer starts with a minus (Bluebook). Every live
 *  typed answer in the bank can be typed in it and grades correct (scripts/exams/typed-keys-fit.ts,
 *  2026-12-07); a longer decimal is entered shortened, which grading accepts (isSatShortenedDecimal). */
export const answerLimit = (text: string) => (text.startsWith("-") ? 6 : 5);

/** A mixed number, whole or half typed. The SAT does not take one, so the box keeps it as it was typed
 *  and says how to put it: with the space dropped, 3 1/2 would read as 31/2. */
const MIXED = /^-?\d+ \d+(?:\/\d*)?$/;
const MIXED_MOST = 9;

const MIXED_NOTE = "Enter a mixed number as one fraction or as a decimal.";
const COMMA_NOTE = "Leave out commas. A decimal needs a point.";
const OTHER_NOTE = "Enter only a number, a fraction or a decimal.";
const LONG_NOTE = "A long decimal can stop here.";
const ZERO_BELOW = "A fraction cannot have 0 on the bottom.";
const OVER_ZERO = /\d\/-?(?:0+\.?0*|\.0+)$/;
const UNFINISHED = "This is not a number yet. Finish it, then submit.";

const SPACE_NOTE = `Leave out spaces. ${MIXED_NOTE}`;

const orList = (ways: string[]) => ways.join(", ").replace(/, ([^,]*)$/, " or $1");

/** Two points in one number, two fraction bars, or a minus anywhere but in front: no more typing mends it. */
const NEVER = /\.\d*\.|\/.*\/|[\d.]-|--/;

/** What a typed answer needs said for as long as it stands in the box. */
export function standingNote(value: string): string | null {
  const text = value.trim();
  if (OVER_ZERO.test(text)) return ZERO_BELOW;
  if (NEVER.test(text)) return OTHER_NOTE;
  if (!MIXED.test(text)) return null;
  const parts = /^(-?)(\d+) (\d+)\/(\d+)$/.exec(text);
  if (!text.includes("/")) return SPACE_NOTE;
  if (!parts || Number(parts[4]) === 0 || Number(parts[3]) >= Number(parts[4])) return MIXED_NOTE;
  const [, sign, whole, top, bottom] = parts;
  const one = `${sign}${Number(whole) * Number(bottom) + Number(top)}/${bottom}`;
  const ways = waysToType(one).filter((way) => !way.includes("/"));
  return `Enter ${text} as ${orList(one.length <= answerLimit(one) ? [one, ...ways] : ways)}.`;
}

function fullNote(text: string): string {
  const limit = answerLimit(text);
  if (text.includes("/")) return "That fraction does not fit. Enter it as a decimal.";
  const zero = /^(-?)0(\.\d+)$/.exec(text);
  if (zero) {
    const shorter = `${zero[1]}${zero[2]}`.slice(0, limit);
    // under a tenth, the zeros take the room of digits that count: 0.0375 would end as 0.037
    return zero[2].startsWith(".0")
      ? `Only ${limit} characters fit. Leave off the first zero: ${shorter}`
      : `${LONG_NOTE} Without the first zero, one more digit fits: ${shorter}`;
  }
  if (/\.\d/.test(text.slice(0, limit))) return LONG_NOTE;
  return `Only ${limit} characters fit.`;
}

export type Typed = {
  value: string;
  /** What was typed and did not fit, so the next key is read after it. */
  rest: string;
  note: string | null;
};

/** The box after a key or a paste: `raw` is what the field now holds, `before` what it held. */
export function typeAnswer(
  before: Pick<Typed, "value" | "rest"> & { note?: string | null },
  raw: string
): Typed {
  const on = before.rest && raw.length > before.value.length && raw.startsWith(before.value);
  const all = on ? before.value + before.rest + raw.slice(before.value.length) : raw;
  // a minus as a phone, a word processor or a web page writes it: −, –, —
  const text = all.replace(/[−–—]/g, "-").replace(/\s+/g, " ").trimStart();
  // a warning about a sign stays while the answer grows: "3,5" reads as 35 only once the 5 is there
  const grows = raw.length > before.value.length && raw.startsWith(before.value);
  const still = grows && (before.note === COMMA_NOTE || before.note === OTHER_NOTE);
  const dropped = text.includes(",")
    ? COMMA_NOTE
    : /[^0-9./\- ]/.test(text)
      ? OTHER_NOTE
      : still
        ? (before.note ?? null)
        : null;
  const spaced = text.replace(/[^0-9./\- ]/g, "");
  if (/^-?\d+ $/.test(spaced) || MIXED.test(spaced)) {
    const value = spaced.slice(0, MIXED_MOST);
    return { value, rest: "", note: dropped ?? standingNote(value) };
  }
  const kept = spaced.replace(/ /g, "");
  const value = kept.slice(0, answerLimit(kept));
  if (value === kept) return { value, rest: "", note: dropped ?? standingNote(value) };
  return { value, rest: kept.slice(value.length), note: fullNote(kept) };
}

/** Only what an answer can be made of, up to the SAT's limit. */
export const cleanAnswer = (text: string) => typeAnswer({ value: "", rest: "" }, text).value;

/** The box had to cut what was typed, and what is left cannot be meant: a piece of a fraction (125/16
 *  stands as 125/1), or nothing but zeros (0.0003 as 0.000). Practice does not send it. */
export const isCutPiece = ({ value, rest }: Pick<Typed, "value" | "rest">): boolean =>
  !!rest && (`${value}${rest}`.includes("/") || /^-?0\.0+$/.test(value));

/** Why an answer cannot be sent yet, or null when it reads as a number. */
export const unreadyNote = (value: string): string | null =>
  parseExactAnswer(value) ? null : (standingNote(value) ?? UNFINISHED);

/** Practice, an answer that is right but not as the SAT takes it: said in place of a grade. */
export function closeNote(value: string): string {
  const text = value.trim();
  if (text.includes("/"))
    return `Close. ${standingNote(text) ?? `${text} reads as ${text.replace("/", " over ")}. ${MIXED_NOTE}`}`;
  return text.length < answerLimit(text)
    ? "Close. The SAT wants more digits: fill the box."
    : "Close. The SAT wants one more digit: leave off the first zero.";
}

/** Under a graded answer: the math was right and only the typing cost the point, or it counted here and
 *  the SAT wants it fuller. */
export function gradedNote(typed: string, correct: string, right: boolean): string | null {
  const [value, answer] = [parseNumericAnswer(typed), parseNumericAnswer(correct)];
  const ways = waysToType(correct);
  if (answer === null || !ways.length) return null;
  if (right) {
    if (value === null || Math.abs(value - answer) <= 1e-9) return null;
    if (isSatShortenedDecimal(typed, correct) || nearAnswer(typed, correct) !== "short")
      return null;
    return `Counted. On the SAT, fill the box: ${orList(ways.filter((way) => !way.includes("/")))}`;
  }
  const near = nearAnswer(typed, correct);
  if (near === "mixed") return `Your math was right. The SAT takes ${orList(ways)}, not ${typed}.`;
  if (near !== "short") return null;
  // an answer that ends within the box can also be missed by a slip that lands beside it (13.3 feet for
  // 13 feet 3 inches), so only the typing is spoken of
  return decimalFits(correct) && !cutByBox(typed)
    ? `Close, but this answer has to be exact: enter ${orList(ways)}.`
    : `Your math was right. Only the rounding cost the point: enter ${orList(ways)}.`;
}
