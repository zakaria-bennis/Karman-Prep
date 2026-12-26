// Equation lines in a math stem (founder, 2026-12-17): an equation, inequality or expression set on
// a line of its own is shown centered, apart from the words, like the real test, and can be sent
// to the calculator. Some of the bank stores these lines as math ("\(y = 5x + 7\)"), some as plain
// words ("g(x) = (x + 17)(t − x)"). Both become one block of math here. Display only: the stored
// text is never changed. Stems only, never answer choices (a choice is always a line of its own).

import { parseSerializedFunctionLines } from "./serialized-function-math";

const SUPERSCRIPT: Record<string, string> = {
  "⁰": "0",
  "¹": "1",
  "²": "2",
  "³": "3",
  "⁴": "4",
  "⁵": "5",
  "⁶": "6",
  "⁷": "7",
  "⁸": "8",
  "⁹": "9",
  "⁻": "-",
  ⁿ: "n",
  ˣ: "x",
  ᵗ: "t",
};
const SUPERSCRIPT_RUN = /[⁰¹²³⁴⁵⁶⁷⁸⁹⁻ⁿˣᵗ]+/g;

// Only these characters may appear in a plain-text equation line.
const PLAIN_CHARS = /^[A-Za-z0-9 .,+\-−=<>≤≥≠()[\]|/×·÷√^π%'⁰¹²³⁴⁵⁶⁷⁸⁹⁻ⁿˣᵗ]+$/;
const RELATION = /[=<>≤≥≠]/;
// Short words that are prose, never a product of two variables.
const PROSE_WORDS = new Set([
  "is", "of", "in", "at", "to", "or", "an", "if", "be", "by", "on", "as", "so", "it", "we", "no",
  "do", "up", "my", "me", "he", "us", "am", "and", "the", "for",
]); // prettier-ignore

/** A plain-text line that is only an equation or inequality, as LaTeX; otherwise null. */
export function plainEquationLatex(line: string): string | null {
  const t = line.trim();
  if (t.length < 3 || t.length > 90 || !PLAIN_CHARS.test(t) || !RELATION.test(t)) return null;
  // every side of every relation holds something ("x =" is a sentence cut short, not an equation)
  if (t.split(/[=<>≤≥≠]+/).some((side) => !/[A-Za-z0-9]/.test(side))) return null;
  // words are prose: a letter run is at most two letters ("kx", "ab"), and never a short word
  for (const run of t.match(/[A-Za-z]+/g) ?? [])
    if (run.length > 2 || PROSE_WORDS.has(run.toLowerCase())) return null;
  // a list label ("I. 12x + 10.5y = 7.5") or a sentence's end is not part of the math
  if (/^[IVX]+\.\s/.test(t) || /[.,]$/.test(t)) return null;
  return toLatex(t);
}

/** Plain math notation as LaTeX. */
function toLatex(plain: string): string {
  let s = plain
    .replace(/−/g, "-")
    .replace(SUPERSCRIPT_RUN, (run) => `^{${[...run].map((c) => SUPERSCRIPT[c]).join("")}}`)
    .replace(/(\d),(?=\d{3}(?!\d))/g, "$1{,}")
    .replace(/×/g, "\\times ")
    .replace(/·/g, "\\cdot ")
    .replace(/÷/g, "\\div ")
    .replace(/≤/g, "\\le ")
    .replace(/≥/g, "\\ge ")
    .replace(/≠/g, "\\ne ")
    .replace(/π/g, "\\pi ")
    .replace(/%/g, "\\%");
  s = groupAfter(s, "^", (inner) => `^{${inner}}`);
  s = groupAfter(s, "√", (inner) => `\\sqrt{${inner}}`);
  return s.replace(/\s+/g, " ").trim();
}

/** "^(x/4)" → "^{x/4}", "^x" → "^{x}", "√(x+1)" → "\sqrt{x+1}", "√2" → "\sqrt{2}". */
function groupAfter(s: string, mark: string, wrap: (inner: string) => string): string {
  let out = "";
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== mark || s[i + 1] === "{") {
      out += s[i];
      continue;
    }
    let j = i + 1;
    while (s[j] === " ") j++;
    if (s[j] === "(") {
      let depth = 0;
      let k = j;
      for (; k < s.length; k++) {
        if (s[k] === "(") depth++;
        else if (s[k] === ")" && --depth === 0) break;
      }
      if (k >= s.length) {
        out += s[i];
        continue;
      }
      out += wrap(s.slice(j + 1, k));
      i = k;
    } else {
      const m = /^(?:\d+(?:\.\d+)?|[A-Za-z])/.exec(s.slice(j));
      if (!m) {
        out += s[i];
        continue;
      }
      out += wrap(m[0]);
      i = j + m[0].length - 1;
    }
  }
  return out;
}

/** A whole line's math, or null: one explicit math span alone on the line ("\(y = 5x + 7\)"), a
 *  reviewed serialized function line, or a plain-text equation. */
export function equationLineLatex(line: string): string | null {
  const t = line.trim();
  const explicit = /^\\\((.+)\\\)$/.exec(t) ?? /^\$([^$]+)\$$/.exec(t);
  if (explicit && explicit[1].trim().length >= 3 && !/\\\(|\\\)/.test(explicit[1]))
    return explicit[1].trim();
  // a reviewed serialized line keeps its reviewed LaTeX
  const reviewed = parseSerializedFunctionLines(t);
  if (reviewed.length === 1 && reviewed[0].kind === "inline") return reviewed[0].latex;
  if (reviewed.some((r) => r.kind === "inline")) return null;
  return plainEquationLatex(t);
}

export type EquationLineRun = { kind: "text"; value: string } | { kind: "line"; latex: string };

/** Text split into prose and whole equation lines. The line breaks around an equation line go
 *  with it (it is drawn as its own block). A first or last line counts as whole only when the
 *  text starts or ends a line of the stem. */
export function splitEquationLines(
  text: string,
  atLineStart: boolean,
  atLineEnd: boolean
): EquationLineRun[] {
  const lines = text.split("\n");
  const runs: EquationLineRun[] = [];
  let prose = "";
  let open = 0; // explicit math spans still open: a line inside one is never cut out
  lines.forEach((line, i) => {
    const inside = open > 0;
    open += (line.match(/\\\(/g) ?? []).length - (line.match(/\\\)/g) ?? []).length;
    const whole =
      !inside && open <= 0 && (i > 0 || atLineStart) && (i < lines.length - 1 || atLineEnd);
    const latex = whole && line.trim() ? equationLineLatex(line) : null;
    if (latex === null) {
      prose += line + (i < lines.length - 1 ? "\n" : "");
      return;
    }
    // the break before this line belongs to the block
    if (prose.endsWith("\n")) prose = prose.slice(0, -1);
    if (prose) runs.push({ kind: "text", value: prose });
    prose = "";
    runs.push({ kind: "line", latex });
  });
  if (prose) runs.push({ kind: "text", value: prose });
  return runs;
}
