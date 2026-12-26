// How a choice, or some words of it, is printed where an explanation brings it up again.
import { findQuote } from "@/lib/explanations/quotes";
import { unwrapMathProse, unwrapProse } from "@/lib/quiz/stem-layout";
import { tidyMathText } from "@/lib/quiz/tidy-math";

/** A choice as MathText gets it, in the question and wherever an explanation prints it again. */
export const choiceAsPrinted = (stored: string, math: boolean): string =>
  math ? tidyMathText(unwrapMathProse(stored)) : unwrapProse(stored);

const lettersOf = (text: string) =>
  text
    .replace(/<[^>]+>|\[\[\/?[a-z]\]\]/gi, "")
    .replace(/[^\p{L}\p{N}]/gu, "")
    .toLowerCase();

/** Math as it is stored, without its commands: the "cases" of "\\begin{cases}" is no word of the choice. */
const withoutCommands = (stored: string) =>
  stored.replace(/\\(?:begin|end)\{[a-z]+\*?\}|\\[a-z]+/g, "");

/** "it's", "its", "they're", "their": an apostrophe stands in one choice, and another has a word that begins as
 *  that one does. "What's more," among transitions tests no apostrophe. */
const apostropheTested = (choices: readonly string[]): boolean => {
  const wordsOf = (c: string) => c.toLowerCase().match(/\p{L}[\p{L}'’]*/gu) ?? [];
  return (
    choices.every((c) => c.length < 24) &&
    choices.some((c, i) =>
      wordsOf(c).some(
        (w) =>
          /['’]/.test(w) &&
          choices.some(
            (other, k) =>
              k !== i && wordsOf(other).some((o) => o !== w && o.slice(0, 2) === w.slice(0, 2))
          )
      )
    )
  );
};

/** "<i>Gothic</i>—" as it is read: the "<" of a tag is no sign of math. */
const withoutTags = (stored: string) =>
  stored.replace(/<\/?(?:i|em|b|strong|u|su[bp]|br)\b[^>]*>/gi, "");

/** Two of the choices have the same words, and only their marks differ ("yet," and "yet;"). A line through them
 *  would hide the one thing that is wrong, so in such a question the ones that are out only step back. */
export const onlyMarksDiffer = (choices: readonly string[]): boolean =>
  // "3" and "−3", "1.5" and "15" are numbers; "2004," and "2004;" are a year and a mark, and so is
  // "slip rate (0.2 mm/yr);" among words
  !choices
    .map(withoutTags)
    .some(
      (c) =>
        !/\p{L}{2}.*[^\p{L}]\p{L}{2}/u.test(withoutCommands(c)) &&
        /[$\\π√%≤≥<>=]|\d\.\d|(?<![\p{L}\d])[-−]\s?\d|^[\d\s]*\d[.,/]\d[\d\s]*$/u.test(c)
    ) &&
  (new Set(choices.map(lettersOf)).size < choices.length ||
    // "II only", "Neither I nor II": a line through a numeral makes an H of it
    choices.every(
      (c) => (c.length < 32 && /\bI{1,3}\b/.test(c)) || /^(?:none|neither)\b/i.test(c)
    ) ||
    apostropheTested(choices));

/** Words of a choice that is one piece of math, as math again: "-15t" is stored with the choice's own signs, and
 *  a guide quotes only its letters. Null when they are not math, or too much of it to be sure. */
export function mathOf(words: string, choice: string): string | null {
  const whole = /^\s*(?:\$[^$]+\$|\\\([^]+\\\))\s*$/.test(choice);
  // or they stand in one of the pieces of math in a sentence
  const within = () => (choice.match(/\$[^$]+\$/g) ?? []).some((m) => findQuote(m, words));
  if (!whole && !within()) return null;
  // quoted in pieces ("5x - ... 5x +"): the pieces alone say little, so the choice is printed whole
  if (whole && /\u2026|\.\s?\.\s?\./.test(words))
    return choice.trim().replace(/^(?:\$|\\\()|(?:\$|\\\))$/g, "");
  const known = words.replace(/\b(?:sin|cos|tan)\b/g, "");
  if (!/^[\dA-Za-z\s.,=()+\-−/°^{}]+$/.test(words) || /[A-Za-z]{3}/.test(known)) return null;
  return words
    .replace(/−/g, "-")
    .replace(/°/g, "^\\circ ")
    .replace(/\b(sin|cos|tan)\b/g, "\\$1 ")
    .replace(/^\s*([+-])\s+/, "$1");
}

/** Words quoted in pieces ("in ... 2008", since the number is typeset apart) that stand side by side in the
 *  choice are printed side by side. */
export function joined(words: string, choice: string): string {
  const pieces = words.split(/\s*(?:\u2026|\.\s?\.\s?\.)\s*/);
  const spans = pieces.length > 1 ? findQuote(choice, words) : null;
  if (spans?.length !== pieces.length) return words;
  return pieces.reduce((all, piece, i) => {
    const between = choice.slice(spans[i - 1].end, spans[i].start);
    return `${all}${/[\p{L}\p{N}]/u.test(between) ? " … " : /\s/.test(between) ? " " : ""}${piece}`;
  });
}

/** Words that promise more: a row that is cut does not end on one of them. "These canals cannot …" would even
 *  read as a denial. */
const LOOSE = new RegExp(
  `[\\s,;:]+(?:${[
    "an?|the|this|that|these|those|its|their|his|her|our|your|my|any|some|no|each|every|such|both|either|neither",
    "which|who|whose|what|when|where|why|how|whether|while|whereas|than|as|and|or|nor|but|if|because|since",
    "although|though|unless|until|then|so|rather|more|most|less|very|also|only|even",
    "of|to|in|on|at|by|for|from|with|without|into|about|between|under|over|during|after|before|among|against",
    "through|like|is|are|was|were|be|been|has|have|had|do|does|did|can|could|may|might|must|will|would|shall",
    "should|not|cannot|\\p{L}+n[’']t|he|she|they|we|there",
  ].join("|")})$`,
  "iu"
);

/** Words that were cut off, without the loose ones at their end. */
export function tidy(words: string): string {
  let all = words.trimEnd().replace(/[,;:]$/, "");
  while (LOOSE.test(all)) all = all.replace(LOOSE, "");
  return all;
}

/** The first words of a long choice, with dots for the rest. Never cut inside a piece of math or a tag. */
export function opening(choice: string, most = 90): string {
  if (printedLength(choice) <= most + 12) return choice;
  let all = "";
  for (const word of choice.split(/(?<=\s)/)) {
    all += word;
    const open = (a: RegExp, b: RegExp) =>
      (all.match(a)?.length ?? 0) > (all.match(b)?.length ?? 0) ||
      (a.source === b.source && (all.match(a)?.length ?? 0) % 2 > 0);
    const inside =
      open(/\\\(/g, /\\\)/g) ||
      open(/<\w[^>]*>/g, /<\/\w+>/g) ||
      open(/\$/g, /\$/g) ||
      /<[^>]*$/.test(all);
    if (printedLength(all) >= most && !inside) break;
  }
  return all.trimEnd() === choice.trimEnd()
    ? choice
    : `${tidy(all.trimEnd().replace(/\.$/, ""))}\u00a0…`;
}

/** How long a choice is on the page: "\\left(0, -\\frac{16}{3}\\right)" is a short one, and the marks of italics
 *  are not printed. */
export const printedLength = (choice: string): number =>
  withoutTags(choice)
    .replace(/\[\[\/?\w+\]\]/g, "")
    .replace(/\\(?:begin|end)\{[a-z]+\*?\}/g, "")
    .replace(/\\(?:left|right|[dt]?frac|text|mathrm|displaystyle|,|;|!|\(|\)|\[|\])/g, "")
    .replace(/\\[a-zA-Z]+/g, "x")
    .replace(/[{}$^_]/g, "").length;

/** A minus or an equals sign or a fraction disappears under a level line, so the line runs from corner to corner. */
export const slanted = (stored: string): boolean => {
  const words = stored.trim().replace(/^(?:\$|\\\()\s*|\s*(?:\$|\\\))$/g, "");
  return (
    // "1", "11", "II only": a level line makes another sign of them
    /^(?:[-−]\s?\d.{0,12}|\d|11+|[IVX]{1,3}(?: only|(?:,? and)? [IVX].{0,14})?)$/.test(words) ||
    (printedLength(words) < 40 &&
      (/\\d?frac|[\p{L}\d)}²³]\s?\/\s?[\p{L}\d(]/u.test(words) ||
        /[=<>≤≥]|\\[lg]eq?\b|(?:^|[^\p{L}]|(?<!\p{L})[a-z])[-−]\s?[\d.a-z\\(]/u.test(words)) &&
      !/\p{L}{4}/u.test(withoutCommands(words)))
  );
};

/** "II only" is Roman numerals; "V(t) = 240" is a function named V. */
export const startsWithNumeral = (choice: string): boolean => /^[IVX]+\b(?!\s*\()/.test(choice);

/** A choice that is math from end to end, and short: a piece of it alone would read as the whole ("A 5x"). */
export function shortMath(choice: string, most = 30): boolean {
  // "I and II only"
  if (/^(?:[IVX]+|and|only|[\s,])+$/.test(choice)) return true;
  const seen = choice.replace(
    /\\(?:begin|end)\{[a-z]+\}|\\[a-z]+|\b(?:and|or|only)\b|[${}\\^_()\s]/g,
    ""
  );
  // "prs" inside one piece of math is a product of three letters, not a word
  const product =
    /^\s*(?:\$[^$]+\$|\\\((?:(?!\\\))[^])+\\\))\s*$/.test(choice) &&
    !/\\(?:text|math)/.test(choice);
  return (
    seen.length < most &&
    /\d|[=$\\<>≤≥]/.test(withoutTags(choice)) &&
    (product || !/\p{L}{3}/u.test(seen))
  );
}
