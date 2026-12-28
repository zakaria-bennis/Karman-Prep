/** SAT numeric forms: signed decimals and fractions; never expressions or units. */
export function parseNumericAnswer(value: string): number | null {
  const text = value.trim();
  if (/^[+-]?\d+\s*\/\s*[+-]?\d+$/.test(text)) {
    const [top, bottom] = text.split("/").map((part) => Number(part.trim()));
    const result = top / bottom;
    return bottom !== 0 && Number.isFinite(result) ? result : null;
  }
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return null;
  const result = Number(text);
  return Number.isFinite(result) ? result : null;
}

/** An exact rational value: numerator over a positive denominator. */
export type Rational = { num: bigint; den: bigint };

const [ZERO, ONE, TWO, FIVE, TEN] = [0, 1, 2, 5, 10].map((n) => BigInt(n));
const abs = (n: bigint) => (n < ZERO ? -n : n);

/** Exact value of a numeric answer (no floating point), or null when it is not one. */
export function parseExactAnswer(value: string): Rational | null {
  const text = value.trim();
  const fraction = /^([+-]?)(\d+)\s*\/\s*([+-]?)(\d+)$/.exec(text);
  if (fraction) {
    const den = BigInt(fraction[4]);
    if (den === ZERO) return null;
    const negative = (fraction[1] === "-") !== (fraction[3] === "-");
    return { num: (negative ? -ONE : ONE) * BigInt(fraction[2]), den };
  }
  const decimal = /^([+-]?)(\d*)(?:\.(\d*))?$/.exec(text);
  if (!decimal || `${decimal[2]}${decimal[3] ?? ""}` === "") return null;
  const places = (decimal[3] ?? "").length;
  const digits = BigInt(`${decimal[2]}${decimal[3] ?? ""}`);
  return { num: (decimal[1] === "-" ? -ONE : ONE) * digits, den: TEN ** BigInt(places) };
}

/** Characters the shortest exact decimal of `value` needs, or Infinity when it repeats. */
function exactDecimalLength(value: Rational): number {
  let den = value.den / gcd(abs(value.num), value.den);
  let twos = 0;
  let fives = 0;
  while (den % TWO === ZERO) [den, twos] = [den / TWO, twos + 1];
  while (den % FIVE === ZERO) [den, fives] = [den / FIVE, fives + 1];
  if (den !== ONE) return Infinity;
  const places = Math.max(twos, fives);
  const whole = abs(value.num) / value.den;
  const wholeLength = whole === ZERO ? (places === 0 ? 1 : 0) : whole.toString().length;
  return (value.num < ZERO ? 1 : 0) + wholeLength + (places > 0 ? 1 + places : 0);
}

function gcd(a: bigint, b: bigint): bigint {
  while (b !== ZERO) [a, b] = [b, a % b];
  return a;
}

/**
 * The official SAT (Bluebook) rule for decimal entries: a positive answer has 5
 * characters and a negative one 6 (with the minus sign). When the exact answer
 * does not fit, a decimal that fills every character and is the answer either
 * truncated or rounded at its last digit is accepted (2/3: .6666, .6667, 0.666,
 * 0.667, but not .67 or 0.67). Answers that fit must be entered exactly.
 */
export function isSatShortenedDecimal(entry: string, answer: string): boolean {
  const correct = parseExactAnswer(answer);
  const match = /^(-?)(\d*)(?:\.(\d+))?$/.exec(entry.trim());
  if (!correct || !match || `${match[2]}${match[3] ?? ""}` === "") return false;
  const [text, sign, whole] = match;
  const places = match[3] ?? "";
  const limit = correct.num < ZERO ? 6 : 5;
  if (text.length !== limit || exactDecimalLength(correct) <= limit) return false;
  // Padding zeros ("00.33") take characters without adding precision.
  if (whole.length > 1 && whole.startsWith("0")) return false;
  if ((sign === "-") !== correct.num < ZERO) return false;
  const scale = TEN ** BigInt(places.length);
  const scaled = abs(correct.num) * scale;
  const truncated = scaled / correct.den;
  const rounded = (TWO * scaled + correct.den) / (TWO * correct.den);
  const typed = BigInt(`${whole}${places}`);
  // A run of zeros (".0000" for 1/100000) is never an accepted SAT entry.
  return typed !== ZERO && (typed === truncated || typed === rounded);
}

/** How far a decimal to three places may lie from the answer, as a share of it: 1 in 100. */
const MARGIN = BigInt(100);

/**
 * The founder's margin of error (Dec 25, 2026): a decimal carried to at least three places counts
 * when it is the answer truncated or rounded there, with or without the zero before the point
 * (14/19: .737, 0.737, .736). The SAT itself takes 0.882 for 15/17, and .882 is the same number.
 * Small answers need more places, because three are too coarse for them: 0.0029 is not 0.003.
 */
export function isWithinDecimalMargin(entry: string, answer: string): boolean {
  const correct = parseExactAnswer(answer);
  const match = /^(-?)(?:0|[1-9]\d*)?\.(\d{3,})$/.exec(entry.trim());
  const typed = match && parseExactAnswer(entry);
  if (!correct || !match || !typed || typed.num === ZERO) return false;
  if ((match[1] === "-") !== correct.num < ZERO) return false;
  if (!isCutOf(typed, correct)) return false;
  const scaled = abs(correct.num) * typed.den;
  return abs(abs(typed.num) * correct.den - scaled) * MARGIN <= scaled;
}

/** Is a typed decimal the answer truncated or rounded at the decimal's own last place? */
function isCutOf(typed: Rational, correct: Rational): boolean {
  const scaled = abs(correct.num) * typed.den;
  const digits = abs(typed.num);
  return (
    digits === scaled / correct.den || digits === (TWO * scaled + correct.den) / (TWO * correct.den)
  );
}

/**
 * The student's math was right and only the way it was typed is not what the SAT takes: "short" is the
 * answer rounded or cut too early (0.74 for 14/19, 0.037 for 3/80), "mixed" a mixed number (3 1/2, or
 * 31/2 typed for it). Ask only about an entry that is not right. One digit alone (.7) says too little to
 * be called right, unless it is all the box left of a decimal with its zero in front (0.002).
 */
export function nearAnswer(entry: string, answer: string): "short" | "mixed" | null {
  const text = entry.trim();
  const correct = parseExactAnswer(answer);
  if (!correct) return null;
  const mixed = /^(-?)(\d+)( ?)(\d*)\/(\d+)$/.exec(text);
  if (mixed) {
    const [, sign, first, space, second, bottom] = mixed;
    const digits = `${first}${second}`;
    const splits = space
      ? [first.length]
      : Array.from({ length: Math.max(0, digits.length - 1) }, (_, i) => i + 1);
    const den = BigInt(bottom);
    const isIt = splits.some((at) => {
      const [whole, top] = [digits.slice(0, at), digits.slice(at)];
      if (!top || den === ZERO || BigInt(top) >= den || /^0/.test(top)) return false;
      const num = (BigInt(whole) * den + BigInt(top)) * (sign ? -ONE : ONE);
      return num * correct.den === correct.num * den;
    });
    return isIt ? "mixed" : null;
  }
  const decimal = /^(-?)(\d*)\.(\d+)$/.exec(text);
  const typed = decimal && parseExactAnswer(text);
  if (!decimal || !typed || typed.num === ZERO) return null;
  if ((decimal[1] === "-") !== correct.num < ZERO) return null;
  if (!isCutOf(typed, correct)) return null;
  if (cutByBox(text)) return "short";
  if (abs(typed.num) < TEN) return null;
  // an answer that fits the box whole is close only within the margin: 1.0 is not 0.96
  if (!decimalFits(answer)) return "short";
  const [is, was] = [abs(typed.num) * correct.den, abs(correct.num) * typed.den];
  return abs(is - was) * MARGIN <= was ? "short" : null;
}

/** Does the whole decimal of an answer fit the box, without the zero in front? */
export function decimalFits(answer: string): boolean {
  const value = parseExactAnswer(answer);
  return !!value && exactDecimalLength(value) <= (value.num < ZERO ? 6 : 5);
}

/** A decimal that fills the box with the zero in front, where one more digit might have stood. */
export const cutByBox = (entry: string) => /^(?:0\.\d{3}|-0\.\d{3})$/.test(entry.trim());

/** How an answer can be typed in the box: the decimal, and the fraction where it fits. A decimal that
 *  never fits is given as the SAT takes it, rounded, without the zero in front and with it. */
export function waysToType(answer: string): string[] {
  const value = parseExactAnswer(answer);
  if (!value) return [];
  const by = gcd(abs(value.num), value.den);
  const [top, bottom] = [abs(value.num) / by, value.den / by];
  const sign = value.num < ZERO ? "-" : "";
  const limit = sign.length + 5;
  const decimal = (places: number) => {
    const digits = ((TWO * top * TEN ** BigInt(places) + bottom) / (TWO * bottom))
      .toString()
      .padStart(places + 1, "0");
    const [whole, rest] = [digits.slice(0, digits.length - places), digits.slice(-places)];
    return places ? `${sign}${whole}.${rest}` : `${sign}${whole}`;
  };
  const noZero = (text: string) => text.replace(/^(-?)0\./, "$1.");
  const out: string[] = [];
  const length = exactDecimalLength(value);
  if (length <= limit) {
    const whole = top / bottom;
    const places =
      bottom === ONE ? 0 : length - sign.length - 1 - (whole ? String(whole).length : 0);
    const exact = decimal(places);
    out.push(exact.length <= limit ? exact : noZero(exact));
  } else {
    for (let places = 4; places > 0; places--) {
      const text = decimal(places);
      const tries = text.length > limit ? [noZero(text)] : [text];
      for (const t of tries) if (t.length === limit) out.push(t);
    }
  }
  const fraction = `${sign}${top}/${bottom}`;
  if (bottom !== ONE && fraction.length <= limit) out.push(fraction);
  return out;
}
