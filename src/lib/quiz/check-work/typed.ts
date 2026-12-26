// Math as it is typed into the calculator, held against the question's own: was an equation copied wrong?
// By its signs alone, with no solving. Pure.

/** The signs of a line, one by one; f(x) and y are the same graph. */
export function signsOf(latex: string): string[] {
  const s = latex
    // solving with ~ in place of = is the calculator's own way
    .replace(/\\sim(?![a-z])|~/g, "=")
    .replace(/\\(left|right|,|;|!|:|quad|displaystyle|nobreak)(?![a-zA-Z])|\\ |\s|\$/g, "")
    .replace(/\\(d|t)frac/g, "\\frac")
    .replace(/\\(cdot|times)(?![a-zA-Z])/g, "*")
    .replace(/−/g, "-")
    .replace(/(\d),(?=\d{3})|(\d)\{,\}(?=\d{3})/g, "$1$2")
    .replace(/\b[a-z]\(x\)=|=[a-z]\(x\)$/, (m) => (m.startsWith("=") ? "=y" : "y="))
    .replace(/([\^_])\{(\w)\}/g, "$1$2");
  return s.match(/\d+(?:\.\d+)?|\.\d+|\\[a-zA-Z]+|\S/g) ?? [];
}

const NUMBER = /^[\d.]+$/;
const LETTER = /^[a-z]$/i;

/** How `typed` differs from `given` when only one sign does: a number, a plus for a minus, one left out. */
function oneOff(typed: string[], given: string[]): boolean {
  const [a, b] = [typed, given];
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  let [x, y] = [a.length - 1, b.length - 1];
  while (x >= i && y >= i && a[x] === b[y]) [x, y] = [x - 1, y - 1];
  const [was, is] = [b.slice(i, y + 1), a.slice(i, x + 1)];
  if (was.length > 1 || is.length > 1) return false;
  // a letter given a number, or a number a letter, is a try and not a slip
  if (was[0] && is[0] && LETTER.test(was[0]) !== LETTER.test(is[0])) return false;
  // times signs may be left out
  if ((was[0] ?? is[0]) === "*" && was.length !== is.length) return false;
  return was.length + is.length > 0;
}

/** An equation the question gives and the student typed wrong, and never typed right. */
export function mistyped(
  rows: string[],
  givens: string[],
  /** Anything else on the page they may have typed on purpose. */
  others: string[] = []
): { row: number; given: string } | null {
  const typed = rows.map(signsOf);
  const known = givens.filter((g) => /=/.test(g)).map((g) => ({ g, signs: signsOf(g) }));
  const all = [...givens, ...others].map((o) => signsOf(o).join(" "));
  for (const { g, signs } of known) {
    if (signs.length < 5 || !signs.some((s) => NUMBER.test(s))) continue;
    if (typed.some((t) => t.join(" ") === signs.join(" "))) continue;
    // "4x − 6" alone, or with y in front, is the same equation in the making
    const row = typed.findIndex((t) => oneOff(t, signs) && !all.includes(t.join(" ")));
    if (row >= 0) return { row, given: g };
  }
  return null;
}

/** −3, (4) and (−3) as one sign each. */
const wholeNumbers = (latex: string) =>
  signsOf(latex)
    .join(" ")
    .replace(/\( (-)? ?([\d.]+) \)/g, "$1$2")
    .split(" ");
const PUT_IN = /^-?[\d.]+$/;

/** An answer choice or a point tried out: numbers put in place of the letters of an equation the question
 *  gives, or of the line's own left side (x − 3y = 0 − 3(−3)). That it does not come out is no mistake. */
export function triedOut(line: string, givens: string[]): boolean {
  const fits = (from: string[], to: string[]) =>
    from.length >= 3 &&
    from.length === to.length &&
    from.some((s, i) => s !== to[i]) &&
    from.every((s, i) => s === to[i] || (LETTER.test(s) && PUT_IN.test(to[i])));
  const signs = wholeNumbers(line);
  const [left, right = []] = signs
    .join(" ")
    .split(" = ")
    .map((s) => s.split(" "));
  if (left.length >= 3 && fits(left, right)) return true;
  return givens.some((g) => {
    const from = wholeNumbers(g);
    if (!/[=<>]|\\[lg]e/.test(g)) return false;
    // "= 20" may come after it
    const next = signs[from.length];
    return (next === undefined || next === "=") && fits(from, signs.slice(0, from.length));
  });
}
