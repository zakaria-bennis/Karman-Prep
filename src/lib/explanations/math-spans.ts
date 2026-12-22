// Plain text with math in it (\(...\), $...$ or $$...$$), read without cutting a piece of math in two:
// its sentences, and the lines of math it holds. Pure.

export type Piece = { math: boolean; text: string; start: number };

const MATH = /\\\([\s\S]*?\\\)|\$\$(?:\\\$|[^$])+?\$\$|\$(?:\\\$|[^$\n])+?\$/g;

/** "$25 and $30" is money, not math: a dollar span with a space just inside it is left as words. */
const isMoney = (span: string) =>
  span.startsWith("$") && !span.startsWith("$$") && /^\$\d[^$\\=^_]*\s\$$/.test(span);

export function pieces(text: string): Piece[] {
  const out: Piece[] = [];
  let from = 0;
  for (const m of text.matchAll(MATH)) {
    if (isMoney(m[0])) continue;
    const at = m.index ?? 0;
    if (at > from) out.push({ math: false, text: text.slice(from, at), start: from });
    out.push({ math: true, text: m[0], start: at });
    from = at + m[0].length;
  }
  if (from < text.length) out.push({ math: false, text: text.slice(from), start: from });
  return out;
}

/** The TeX inside a span's marks. */
export const texOf = (span: string): string =>
  span.replace(/^(?:\\\(|\$\$|\$)|(?:\\\)|\$\$|\$)$/g, "").trim();

/** Names and short forms that end in a period without ending the sentence. */
const SHORT_FORM =
  /(?:^|[\s(“"])(?:Dr|Mr|Mrs|Ms|Prof|St|Jr|Sr|vs|etc|No|approx|ca|cf|Gen|Lt|Col|Sgt|Rev|Mt|Fig|[A-Z]|[ap]\.m|e\.g|i\.e|U\.S|U\.K|D\.C|B\.C|A\.D)\.$/;

/** The text as sentences, each with the spaces after it, so they join back into the same text. */
export function sentences(text: string): string[] {
  // a piece of math never ends a sentence by a mark inside it: it is stood in for by letters
  const masked = pieces(text)
    .map((p) => (p.math ? "x".repeat(p.text.length) : p.text))
    .join("");
  const out: string[] = [];
  let from = 0;
  const END = /[.!?…]+["”’')\]]*\s+/g;
  for (const m of masked.matchAll(END)) {
    const end = (m.index ?? 0) + m[0].length;
    const before = masked.slice(from, (m.index ?? 0) + 1);
    const next = masked[end];
    if (next === undefined) break;
    if (/[.]/.test(m[0]) && SHORT_FORM.test(before)) continue;
    if (/[a-z]/.test(next) && !m[0].includes("?") && text[end] === masked[end]) continue;
    out.push(text.slice(from, end));
    from = end;
  }
  if (from < text.length) out.push(text.slice(from));
  return out;
}

/** The first place `mark` stands outside math, or -1. */
export function outside(text: string, mark: RegExp): number {
  for (const p of pieces(text)) {
    if (p.math) continue;
    const i = p.text.search(mark);
    if (i >= 0) return p.start + i;
  }
  return -1;
}

/** Length as it reads on screen: a fraction or a root is a few characters, not its TeX. */
export function shownLength(text: string): number {
  return pieces(text).reduce(
    (sum, p) =>
      sum + (p.math ? texOf(p.text).replace(/\\[a-zA-Z]+|[{}\\^_]/g, "").length : p.text.length),
    0
  );
}
