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
  if (c === "∘") return "°"; // how typeset math draws a degree sign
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
    // a degree sign as math writes it
    const degree = /^\^\s?(?:\\circ|\{\s?\\circ\s?\})/.exec(text.slice(i, i + 9));
    if (degree) {
      plain += "°";
      at.push(i + degree[0].length - 1);
      i += degree[0].length;
      continue;
    }
    // nor the marks that raise a power ("8x^2" is on the page as "8x2"), nor the one before a money or percent sign
    if (
      "\u2060\u200b^{}".includes(text[i]) ||
      (text[i] === "\\" && /[$%]/.test(text[i + 1] ?? ""))
    ) {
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

/** Typeset math is drawn with its spaces as gaps, not letters ("sin 24°" is stored on the page as
 *  "sin24°"), so a quote with math in it may differ by its spaces. */
const MATH_LIKE = /[\d=+<>≤≥^°()]/;
const tight = ({ plain, at }: { plain: string; at: number[] }) => {
  const kept = at.filter((_, i) => plain[i] !== " ");
  return { plain: plain.replace(/ /g, ""), at: kept };
};

/** Where the words stand in the text, whole words only, or null. A quote with its middle left out
 *  ("the walls ... were thick") is found as the pieces on each side. */
export function findQuote(text: string, quote: string): Span[] | null {
  const copied = quote
    .split(/\s*(?:\u2026|\.\s?\.\s?\.)\s*/)
    .filter((p) => /[\p{L}\p{N}]/u.test(p));
  const pieces = copied
    // the period that ends "a.m." is part of the word
    .map((p) =>
      comparable(p).plain.replace(/^[\s"'.,;:]+|(?:[\s"',;:]|(?<!\b[a-z]\.[a-z])\.)+$/g, "")
    );
  if (!pieces.length) return null;
  const spaced = comparable(text);
  const spans =
    place(text, spaced, pieces) ??
    (MATH_LIKE.test(quote)
      ? place(
          text,
          tight(spaced),
          pieces.map((p) => p.replace(/ /g, ""))
        )
      : null);
  // "the grains'" ends with a mark that is part of the word
  return (
    spans?.map((s, k) =>
      /s['’]\s*$/i.test(copied[k]) && /['’]/.test(text[s.end] ?? "") ? { ...s, end: s.end + 1 } : s
    ) ?? null
  );
}

function place(
  text: string,
  { plain, at }: { plain: string; at: number[] },
  pieces: readonly string[]
): Span[] | null {
  // read in the text itself: a quote may start on a minus sign right after a word
  const cuts = (piece: string, i: number) =>
    (isWord(piece[0]) && isWord(text[at[i] - 1])) ||
    (isWord(piece[piece.length - 1]) && isWord(text[at[i + piece.length - 1] + 1]));
  const found: number[] = [];
  let from = 0;
  for (const piece of pieces) {
    let i = plain.indexOf(piece, from);
    while (i >= 0 && cuts(piece, i)) i = plain.indexOf(piece, i + 1);
    if (i < 0) return null;
    found.push(i);
    from = i + piece.length;
  }
  // "x ... years after" means the x beside "years", not the first one on the page
  for (let k = pieces.length - 2; k >= 0; k--) {
    const piece = pieces[k];
    let i = plain.lastIndexOf(piece, found[k + 1] - piece.length);
    while (i > found[k] && cuts(piece, i)) i = plain.lastIndexOf(piece, i - 1);
    found[k] = Math.max(i, found[k]);
  }
  return pieces.map((piece, k) => {
    const i = found[k];
    // "sin x" takes its degree sign with it, "V" its prime ("V′" is another point than V), "A" the angle sign before it, and a quotation that opens in the
    // words the mark that closes it
    const from = text[at[i] - 1] === "∠" ? at[i] - 1 : at[i];
    const end = at[i + piece.length - 1] + 1;
    const own = text.slice(from, end);
    const marks = (own.match(/["“”]/g) ?? []).length;
    // words that begin a quotation and hold the mark that closes it take in the mark that opens it
    const opened = marks % 2 === 1 && /["“]/.test(text[from - 1] ?? "");
    const start = opened ? from - 1 : from;
    const more = marks % 2 && !opened ? /^[.,]?["”]/ : /^(?:[°∘]|[\s\u200b\u2060]{0,2}′+)/;
    return { start, end: end + (more.exec(text.slice(end, end + 5))?.[0].length ?? 0) };
  });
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
