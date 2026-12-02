/**
 * Raw HTML tags a writer copied from a source (2026-12-02: a copied <i>xy</i> reached a dry run).
 *
 * Math text is full of "<" and ">", and single letters like b, i, u, p and s are common variable
 * names, so "$a<b$ and $r>c$" must not read as a tag. A real tag is found only as:
 * - a closing tag, "</b>" (math never writes "</"),
 * - an opening tag whose element is closed again later in the same line, "<b>x</b>", or
 * - a line break, "<br>" or "<br/>".
 * An opening tag needs its name followed by ">", "/" or a space, and no match crosses "$" or a
 * newline.
 */
const NAMES = "i|b|u|s|em|strong|sup|sub|span|div|p|small|big";

const CLOSING = new RegExp(`</(${NAMES})\\s*>`, "i");
const PAIRED = new RegExp(`<(${NAMES})(?:\\s[^<>$\\n]*)?>[^$\\n]*?</\\1\\s*>`, "i");
const BREAK = /<br\s*\/?>/i;

export function hasRawHtml(text: string): boolean {
  return CLOSING.test(text) || PAIRED.test(text) || BREAK.test(text);
}
