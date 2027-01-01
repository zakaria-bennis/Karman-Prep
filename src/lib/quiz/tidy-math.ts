// Evens out the spacing of math written as plain text in an answer choice (founder, 2026-11-17:
// "-13x" is right, "−9 x⁶" with a gap is wrong). The bank holds some choices typed unevenly
// ("−9 x⁶ + 6 x³ −13x + 6"); this changes how they are shown, never what is stored. It is
// deliberately narrow, so prose is left alone:
//   a number, a space, then a letter with a raised power  ->  the space goes ("9 x⁶" -> "9x⁶")
//   a term, a space, then a minus or plus stuck to the next number  ->  a space is put after it
//   ("x³ −13x" -> "x³ − 13x")
// Math set in LaTeX is not touched: it is laid out by the typesetter.
const RAISED = "⁰¹²³⁴⁵⁶⁷⁸⁹";

export function tidyMathText(text: string): string {
  if (/[\\$]/.test(text)) return text;
  return text
    .replace(new RegExp(`(\\d) ([a-zA-Z])(?=[${RAISED}])`, "g"), "$1$2")
    .replace(new RegExp(`([${RAISED}\\w)]) ([−+])(?=[\\da-zA-Z(])`, "g"), "$1 $2 ");
}

const UP: Record<string, string> = {
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
};

/** A power typed with a caret in plain text ("9x^3") is shown raised ("9x³"), and a hyphen
 *  between two terms as a minus sign. Only whole-number powers; LaTeX is left to the typesetter. */
export function raisePowers(text: string): string {
  if (/[\\$]/.test(text)) return text;
  return (
    text
      .replace(/\^(\d+)/g, (_, digits: string) => [...digits].map((d) => UP[d]).join(""))
      // a hyphen between two terms of math (a number or a power before it, a number after)
      .replace(new RegExp(`(\\d[a-zA-Z]?|[${RAISED})]) - (?=[\\d(])`, "g"), "$1 − ")
  );
}

/** Work in pieces, some of them colored, has a space between two pieces. A sign that ends or starts a piece
 *  gets the same room on its other side: "180 − 58", not "180− 58". A plus that opens a piece among words is
 *  the sign of the number: "the x-term is +40". */
export const evenSigns = (work: string): string =>
  work
    .replace(/([^\s(])\s*([+-]|\\(?:cdot|times|div))\s*\\\)/g, "$1\\;$2\\)")
    .replace(
      /(?<=\\\)\}?\s*(?:\{\d:)?)\\\(\s*(\+|\\(?:cdot|times|div)(?![a-z]))\s*(?=[^\s\\+])/g,
      "\\($1\\;"
    );

/** Two solutions joined by "or" are too wide for the column of work once they hold more than a few signs:
 *  each then has a line of its own, instead of a break in the middle of the second. */
export function orRows(tex: string): string {
  if (tex.includes("\\begin")) return tex;
  const [first, second, ...more] = tex.split(/\\text\{\s*or\s*\}/);
  if (!second || more.length || !first.includes("=") || !second.includes("=")) return tex;
  const signs = tex.replace(/\\text\{\s*or\s*\}|\\[,;: ]|[{}\s]/g, "").replace(/\\[a-zA-Z]+/g, "x");
  return signs.length > 13
    ? `\\begin{aligned}&${first.trim()}\\\\&\\text{or }${second.trim()}\\end{aligned}`
    : tex;
}

/** A power that holds a fraction: small, so its line needs no more room than any other. */
const POWERS = /\^\{(?:[^{}]|\{[^{}]*\})*\}/g;

/** Room over and under the bar of a small fraction, which otherwise touches its numbers, and depth under it,
 *  which lifts the whole of it clear of the line: "x to the 13/5", not "x times 13/5". */
const OVER = "\\rule[-0.2em]{0pt}{0.2em}";
const UNDER = "\\rule[-0.36em]{0pt}{0.91em}";

/** A fraction in a power, and the index of a root, are set a third smaller than other powers, too small to
 *  read. Their numbers get the size of any other power. */
export const readablePowers = (tex: string): string =>
  tex
    .replace(
      /\^\{(-?)\\[dt]?frac\{([^{}]+)\}\{([^{}]+)\}\}/g,
      `^{$1\\frac{\\scriptstyle ${OVER}$2}{\\scriptstyle ${UNDER}$3}}`
    )
    .replace(/\\sqrt\[([^\]{}\\]+)\]/g, "\\sqrt[\\scriptstyle $1]");

/** A formula in a sentence ends its line at a sign between two terms, never inside a parenthesis:
 *  "(x − 3)² +" and "(y + 5)² = 25", not "(y +" and "5)² = 25". A list of points may end its line after a
 *  point: "(−4, 1), (0, −2)," and "(4, 2)". */
export const wholeParens = (tex: string): string =>
  tex
    .replace(/\)\s*,\s*(?=\()/g, "),\\allowbreak ")
    .replace(
      /(?<!\\(?:left|[bB]igg?[lr]?)\s*)\([^()&]{1,40}\)(?:\^(?:\{[^{}]*\}|\w))?/g,
      (group) =>
        /[-+−]/.test(group) && !/\\(?:left|right|[bB]igg?)/.test(group) ? `{${group}}` : group
    );

/** Lines of work one under another: a line with a fraction gets room under it, or its denominator touches
 *  the numerator below, and a little over it. (The typesetter counts the room from the line itself.) */
export function roomyRows(tex: string): string {
  if (!/^\s*\\begin\{(aligned|gathered)\}/.test(tex)) return tex;
  const tall = (row = "") => /\\d?frac/.test(row.replace(POWERS, ""));
  const rows = tex.split(/\\\\(?:\[[^\]]*\])?/);
  // a gap that is asked for sets two pieces of work apart
  const asked = [...tex.matchAll(/\\\\(\[[^\]]*\])?/g)].map((m) => !!m[1]);
  return rows
    .map((row, i) => {
      if (i === rows.length - 1) return row;
      const room = tall(row) ? 0.95 : asked[i] ? 0.75 : tall(rows[i + 1]) ? 0.35 : 0;
      return `${row}\\\\${room ? `[${room.toFixed(2)}em]` : ""}`;
    })
    .join("");
}

/** A minus before a number and the bar of an absolute value carry no class of their own in drawn math. Named here,
 *  they get the same firm line as the other signs (math-lines.css, --math-line). */
export const withThinSigns = (html: string): string =>
  html.replace(/class="((?:mord|mopen|mclose)[^"]*)">(?=[−∣]<)/g, 'class="$1 thin-sign">');

/** The drawn math with its hidden source as it is stored, without what these helpers put in for the eye. */
export const withSource = (html: string, tex: string): string => {
  const source = tex.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  return html.replace(
    /(<annotation encoding="application\/x-tex">)[^<]*/,
    (_, open: string) => open + source
  );
};
