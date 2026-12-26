// How a question is printed, never how it is stored (the final pass on rendering, founder 2026-12-24): the
// bank mixes straight and curly marks, and a line could end between the two halves of a species' name. Each
// change swaps one character for one, so a student's highlights stay on the words they were put on.

/** "Hall's" and "said" with curly marks, also right after a title in italics. Left alone: feet and inches after a number (5'10"), and f'(x). Markup is
 *  shown as it is typed. */
function curlyMarks(text: string): string {
  return (
    text
      .replace(/(?<=\p{L}\p{L})'|(?<=\p{L})'(?=\p{L})|(?<=\d)'(?=s\b)|^'(?=\s|s\b)/gu, "’")
      .replace(/(^|[\s([—–])"(?=[\p{L}\p{N}“‘[])/gu, "$1“")
      // an opening mark that ends its piece, because the light starts on the next word
      .replace(/(?<=[\s([—–])"$/u, "“")
      .replace(/(?<=[\p{L}.,;:!?…)\]’])"/gu, "”")
  );
}

const UNITS =
  "(?:(?:cubic|square)[ \u00a0])?(?:nautical[ \u00a0])?(?:cm|dm|mm|km|pC|(?:pico|nano|micro)[a-z]{3,8}s?|kWh|kW|MW|GW|(?:kilo|mega|giga|tera)watts?(?:-hours?)?|ft|kg|mg|mL|m|g|L|TeV|(?:centi|deci|kilo|milli)?(?:meter|gram|liter)s?|seconds?|minutes?|hours?|cups?|quarts?|gallons?|(?:fluid )?ounces|units?|inch(?:es)?|pounds?|ounces?|miles?|feet|foot|yards?|acres?|days?|weeks?|months?|years?|dollars|degrees|percent|points?|mph|bpm|tons?|decibels?|newtons?|ohms?|kelvins?|fathoms?|BCE|CE|mya|thousand|million|billion|trillion|Ga|Ma|values?)[²³]?(?![\\p{L}\\p{N}])";
const AFTER_NUMBER = new RegExp(`(?<=\\d) (?=${UNITS})`, "gu");
/** " cm" right after a typeset number. */
export const UNIT_AFTER = new RegExp(`^ ${UNITS}`, "u");
/** Words between two others that are printed apart from them, such as the lit ones of an explanation: "210" and
 *  "feet per second" stay together also when the light begins or ends between the two. */
export function besideUnits(words: string, before = "", after = ""): string {
  const start = /\d$/.test(before) && UNIT_AFTER.test(words) ? `\u00a0${words.slice(1)}` : words;
  return /\d $/.test(start) && UNIT_AFTER.test(` ${after}`) ? `${start.slice(0, -1)}\u00a0` : start;
}

/** What never breaks over two lines: "P. ohioensis", "et al.", "choice B", "8 cm", "Line 1". */
const wholeNames = (text: string): string =>
  text
    .replace(/(?<![\p{L}\p{N}.])(\p{Lu}\.) (?=\p{Ll}{3})/gu, "$1\u00a0")
    // "J. Kenji", "January 17"
    .replace(/(?<=(?:^|[\s(“"])\p{Lu}\.) (?=\p{Lu}\p{Ll}+[ -]\p{Lu})/gu, "\u00a0")
    // "George E. Bentley", "P.F. MacNeilage"
    .replace(
      /(?<=\p{Lu}\p{Ll}+ \p{Lu}\.|(?<!\p{L})(?:\p{Lu}\.){2}) (?=\p{Lu}\p{Ll}{2})/gu,
      "\u00a0"
    )
    .replace(
      /\b(January|February|March|April|May|June|July|August|September|October|November|December) (?=\d{1,2}(?!\d))/g,
      "$1\u00a0"
    )
    .replace(AFTER_NUMBER, "\u00a0")
    // "Line 1", "Text 2", "No. 3"
    .replace(
      /\b(Line|Player|Text|Figure|Table|Group|Team|Step|Phase|Type|Ecosphere|No\.) (?=\d)/g,
      "$1\u00a0"
    )
    // "12 p.m.", "K = 82v²"
    .replace(/(?<=\d) (?=[ap]\.m\.)/g, "\u00a0")
    .replace(/(?<![\p{L}\p{N}])(\p{L}) = (?=[\p{L}\p{N}])/gu, "$1\u00a0=\u00a0")
    // "Mr. French", "Philip II"
    .replace(/\b(Mr|Mrs|Ms|Dr|St|Prof)\. (?=\p{Lu})/gu, "$1.\u00a0")
    .replace(/(?<=\p{Lu}\p{Ll}{2,}) (?=(?:II|III|IV|VI{0,3}|IX|X[IVX]{0,4})(?!\p{L}))/gu, "\u00a0")
    // "LH 4"
    .replace(/\b(\p{Lu}{2,3}) (?=\d{1,3}(?![\d,]))/gu, "$1\u00a0")
    .replace(/\bet al\b/g, "et\u00a0al")
    .replace(/\b([Cc]hoice) (?=[A-D]\b)/g, "$1\u00a0")
    // "data set A", "statement I": a letter that is a name never stands alone on the next line
    .replace(
      /(?<=\b(?:[Dd]ata set|[Ss]tatement|[Aa]ngle|[Cc]ircle|[Ss]quare|[Tt]riangle|[Pp]oint|[Gg]roup|[Ss]ample|[Cc]ompany|[Pp]lan)) (?=[A-Z](?![\p{L}\p{N}'’]))/gu,
      "\u00a0"
    );

/** Pieces that stay on one line although a browser may break them at their dash or hyphen: a dash stays with the
 *  word before it, and "x-coordinate", "u-type", "U-238", "Jay-Z", "-ly", "24-ton", "3.0-ounce" and "925–1125"
 *  are whole. So is a word of another language that has a hyphen of its own, in italics or in quotation marks
 *  ("misip-lin"): divided, it would look like an English word at the end of a line. */
const KEPT =
  /(^\p{Ll}{1,9}-[\p{Ll}’']{1,9}$|(?<=[“‘])\p{Ll}{1,9}-[\p{Ll}’']{1,9}(?=[.,]?[”’])|[^\s\u2014-]{1,18}\u2014|(?<![\p{L}\p{N}-])\p{Lu}{1,4}\d{0,2}-\d+[a-z]?|(?<![\p{L}\p{N}-])\p{Lu}[\p{L}\p{N}]{1,8}-\p{Lu}[\p{L}\p{N}]{0,8}(?![\p{L}\p{N}-])|(?<![\p{L}\p{N}-])\p{L}{2,9}-\d{1,3}(?![\p{L}\p{N}-])|(?<=^|[\s“"‘])-\p{Ll}+|(?<![\p{L}\p{N}-])(?:[a-zA-Z]|co)-\p{Ll}{1,11}(?![\p{L}-])|(?<![\d-])\d{2}-\d{2}-\d{2}(?![\d-])|(?<![\d.,-])\d{1,4}(?:\.\d{1,2})?-\p{Ll}{2,9}(?![\p{L}-])|(?<![\d.,-])\d{1,4}[-\u2013]\d{1,4}(?![\d-]|[.,]\d))/u;
export const keptPieces = (text: string): string[] => text.split(KEPT);

export function printedMarks(text: string): string {
  return wholeNames(/['"]/.test(text) && !/<\/?[a-z]/i.test(text) ? curlyMarks(text) : text);
}

/** An explanation sets in italics what its question does: the titles and the names of species. */
export function italicsOf(question: readonly (string | null | undefined)[]): string[] {
  // "Molloy" is a novel and the man in it: a word that also stands upright is left upright
  const upright = question.map((t) =>
    (t ?? "").replace(/<i>.*?<\/i>|\[\[i\]\].*?\[\[\/i\]\]/g, "|")
  );
  const both = (name: string) =>
    /^\p{L}+$/u.test(name) && upright.some((t) => t.split(/[^\p{L}\p{N}]+/u).includes(name));
  const all = italicWords(question);
  // words that a passage speaks of as words (cacao, puma, "-ly"), not one word that it stresses
  const terms = all.filter((t) => /^-?\p{Ll}[\p{Ll}’'-]+$/u.test(t) && !both(t));
  const spokenOf =
    terms.length > 1 ? terms : terms.filter((t) => t.startsWith("-") || times(question, t) > 1);
  return all.filter(
    // "Molloy", and "24 Hours of a Woman's Life"
    (t) => (/^(?:\d+:? )?\p{Lu}/u.test(t) && t.length > 2 && !both(t)) || spokenOf.includes(t)
  );
}

/** Everything these texts set in italics, a stressed word ("a <i>secret</i>") too; the longest first. */
export function italicWords(texts: readonly (string | null | undefined)[]): string[] {
  const found = texts.flatMap((t) =>
    [...(t ?? "").matchAll(/(?:<i>|\[\[i\]\])([^<[]+)(?:<\/i>|\[\[\/i\]\])/g)].map((m) =>
      m[1].trim()
    )
  );
  return [...new Set(found)].filter(Boolean).sort((a, b) => b.length - a.length);
}

const times = (texts: readonly (string | null | undefined)[], word: string): number =>
  texts.reduce(
    (n, t) =>
      n + (t ?? "").split(new RegExp(`(?:<i>|\\[\\[i\\]\\])\\s*${word}\\s*[<[]`)).length - 1,
    0
  );

export function withItalics(text: string, names: readonly string[]): string {
  if (!names.length) return text;
  // a guide may write the apostrophe of a title straight, where the question has a curly one; and the last two
  // words of a text are held together by an unbreakable space
  const any = names
    .map((n) =>
      n
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
        .replace(/['’]/g, "['’]")
        .replace(/[ \u00a0]/g, "[ \\u00a0]")
    )
    .join("|");
  return text
    .split(/(\\\([\s\S]*?\\\))/)
    .map((piece, i) =>
      i % 2
        ? piece
        : piece.replace(
            new RegExp(`(?<![\\p{L}\\p{N}])(?:${any})(?![\\p{L}\\p{N}])`, "gu"),
            "<i>$&</i>"
          )
    )
    .join("");
}
