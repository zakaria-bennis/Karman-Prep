// Parentheses that grow to fit a fraction inside them (founder, 2026-12-20: "I want the
// parentheses to adjust to the height of a fraction ... it just looks a lot nicer"): a pair of
// round brackets whose inside holds a stacked fraction is written \left( … \right), as the stored
// math of the best-set questions already does. Brackets already sized (\left, \big, …) and pairs
// that do not close are left as they are. Display only: the stored text is never changed.

const TALL = /\\[dt]?frac\b|\\binom\b/;
const SIZED = /\\(?:left|right|bigl?|bigr?|Bigl?|Bigr?|biggl?|biggr?|Biggl?|Biggr?|middle)\s*$/;

export function stretchParens(latex: string): string {
  if (!TALL.test(latex) || !latex.includes("(")) return latex;
  const open: number[] = [];
  const pairs: [number, number][] = [];
  for (let i = 0; i < latex.length; i++) {
    const ch = latex[i];
    if (ch === "\\") {
      // skip a command's name, or an escaped character such as \( or \{
      i++;
      while (i < latex.length && /[A-Za-z]/.test(latex[i + 1] ?? "") && /[A-Za-z]/.test(latex[i]))
        i++;
      continue;
    }
    if (ch === "(") open.push(i);
    else if (ch === ")" && open.length) pairs.push([open.pop()!, i]);
  }
  const grow = pairs.filter(
    ([a, b]) => TALL.test(latex.slice(a + 1, b)) && !SIZED.test(latex.slice(0, a))
  );
  if (!grow.length) return latex;
  const at = new Map<number, string>();
  for (const [a, b] of grow) {
    at.set(a, "\\left(");
    at.set(b, "\\right)");
  }
  let out = "";
  for (let i = 0; i < latex.length; i++) out += at.get(i) ?? latex[i];
  return out;
}

/** "|-10|" is the distance of a negative number, not a subtraction, but the typesetter does not know which bar
 *  opens and leaves room around the sign. Bars come in pairs, so every other one opens. */
export function signedBars(latex: string): string {
  if (!/\|\s*-/.test(latex) || latex.includes("{array}")) return latex;
  let open = false;
  return latex.replace(/\\(?:[a-zA-Z]+|.)|\|(\s*-)?/g, (all, minus: string | undefined) => {
    if (all[0] === "\\") return all;
    open = !open;
    return open && minus ? "|{-}" : all;
  });
}
