// Finding words copied from a passage in the passage itself. The copy may differ in ways a reader
// does not see: curly or straight quotes, one space or a line break, a hyphen for a dash, the
// passage's own underline marks. The place returned is in the text as it is stored, so it can be lit.
// Pure: no browser.

/** Marks in stored text that a reader never sees ("<u>", "[[u]]"). */
const UNSEEN = /^(?:<\/?(?:u|i|em|b)>|\[\[\/?[ui]\]\])/i;

function plainChar(c: string): string {
  if (/\s|\u00a0|\u2009/.test(c)) return " ";
  if (/[“”„«»]/.test(c)) return '"';
  if (/[‘’‛`]/.test(c)) return "'";
  if (/[‐‑–—−]/.test(c)) return "-";
  return c.toLowerCase();
}

/** The text as it is compared, with where each kept character came from. */
export function comparable(text: string): { plain: string; at: number[] } {
  let plain = "";
  const at: number[] = [];
  for (let i = 0; i < text.length; ) {
    const hidden = UNSEEN.exec(text.slice(i, i + 8));
    if (hidden) {
      i += hidden[0].length;
      continue;
    }
    if (text[i] === "\u2060" || text[i] === "\u200b") {
      i++;
      continue;
    }
    const c = plainChar(text[i]);
    const last = plain[plain.length - 1];
    // one space for a run of them, one dash for two hyphens, and no space beside a dash
    if (c === "-" && last === " ") {
      plain = plain.slice(0, -1);
      at.pop();
    }
    const again = plain[plain.length - 1];
    if (!(c === " " && (!plain || last === " " || last === "-")) && !(c === "-" && again === "-")) {
      plain += c;
      at.push(i);
    }
    i++;
  }
  return { plain, at };
}

export type Span = { start: number; end: number };

const isWord = (c: string | undefined) => !!c && /[\p{L}\p{N}]/u.test(c);

/** Where the words stand in the text, whole words only, or null. A quote with its middle left out
 *  ("the walls ... were thick") is found as the pieces on each side. */
export function findQuote(text: string, quote: string): Span[] | null {
  const pieces = quote
    .split(/\s*(?:\u2026|\.\s?\.\s?\.)\s*/)
    .map((p) => comparable(p).plain.replace(/^[\s"'.,;:]+|[\s"',;:.]+$/g, ""))
    .filter((p) => /[\p{L}\p{N}]/u.test(p));
  if (!pieces.length) return null;
  const { plain, at } = comparable(text);
  const out: Span[] = [];
  let from = 0;
  for (const piece of pieces) {
    let i = plain.indexOf(piece, from);
    while (i >= 0 && (isWord(plain[i - 1]) || isWord(plain[i + piece.length])))
      i = plain.indexOf(piece, i + 1);
    if (i < 0) return null;
    out.push({ start: at[i], end: at[i + piece.length - 1] + 1 });
    from = i + piece.length;
  }
  return out;
}

/** Everything a question prints that can be quoted: the passage, both texts,
 *  the line above it, then the question's own words (where the bank often keeps the passage). */
export function quotableTexts(q: {
  passage?: string | null;
  passage_a?: string | null;
  passage_b?: string | null;
  passage_intro?: string | null;
  question_text?: string | null;
}): string[] {
  return [q.passage, q.passage_a, q.passage_b, q.passage_intro, q.question_text].filter(
    (t): t is string => typeof t === "string" && t.trim() !== ""
  );
}
