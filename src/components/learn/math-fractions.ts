// Division drawn as a stacked fraction (founder, 2026-12-18: "there is really no math question that
// should have a plain slash in it"). Much of the bank writes division with a slash, in math
// ("\((1-x)/4 - 57 = 7(1-x)/9\)") and in plain words ("1/2 of the"). This draws each one as a
// stacked fraction, the way the real test does. Display only: the stored text is never changed,
// and the math is the same math (a/b is a over b; "7(1-x)/9" is 7(1-x) over 9, as left-to-right
// division reads). When the top or the bottom cannot be told for certain ("1/2x", "a/b/c",
// "\sin x/2") the slash is left as stored.

import type { MathSegment } from "./math-segments";

type Kind =
  | "ws" // spaces and LaTeX spacing
  | "num"
  | "var" // a letter, or a symbol such as \pi
  | "fn" // \sin, \log...: "\sin x/2" cannot be read for certain
  | "atom" // a command with its arguments (\frac{..}{..}, \sqrt{..}), or a fraction made here
  | "group" // { ... }
  | "paren" // ( ... ), [ ... ], \left( ... \right)
  | "op" // + - \pm, and \cdot \times
  | "div" // \div
  | "rel" // = < > \le ...
  | "slash"
  | "sep" // , ;
  | "other"; // anything else: a bar |, an unknown command

type Tally = { made: number; left: number; unread: number };

type Item = {
  kind: Kind;
  /** The item's own LaTeX, with its exponents and subscripts. */
  src: string;
  /** For a group or a bracket: its inside, and the marks around it. */
  inner?: Item[];
  open?: string;
  close?: string;
};

const SPACING = /^(?:\\[,;:! ]|~|\s+)/;
const FUNCTIONS = new Set([
  "sin", "cos", "tan", "sec", "csc", "cot", "log", "ln", "exp", "arcsin", "arccos", "arctan",
]); // prettier-ignore
const RELATIONS = new Set(["le", "ge", "leq", "geq", "ne", "neq", "lt", "gt", "approx", "equiv"]);
const OPERATORS = new Set(["pm", "mp", "cdot", "times"]);
/** Commands whose braced arguments go with them, and how many. */
const ARITY: Record<string, number> = {
  frac: 2, dfrac: 2, tfrac: 2, sqrt: 1, overline: 1, bar: 1, hat: 1, vec: 1, mathbf: 1,
  mathrm: 1, mathit: 1, boldsymbol: 1, text: 1, textrm: 1, textit: 1, textbf: 1, operatorname: 1,
}; // prettier-ignore
const TEXT_COMMANDS = new Set(["text", "textrm", "textit", "textbf", "mathrm", "operatorname"]);

/** The matching close of a bracket or brace opened at `at`, or -1. */
function closing(s: string, at: number, open: string, close: string): number {
  let depth = 0;
  for (let i = at; i < s.length; i++) {
    if (s[i] === "\\") {
      i++;
      continue;
    }
    if (s[i] === open) depth++;
    else if (s[i] === close && --depth === 0) return i;
  }
  return -1;
}

/** Reads one LaTeX string into items. Returns null when it cannot be read with certainty. */
function parse(s: string, tally: Tally): Item[] | null {
  const out: Item[] = [];
  let i = 0;
  const attach = (item: Item) => out.push(item);
  while (i < s.length) {
    const rest = s.slice(i);
    const space = SPACING.exec(rest);
    if (space) {
      out.push({ kind: "ws", src: space[0] });
      i += space[0].length;
      continue;
    }
    // exponent or subscript: hangs on the item before it
    if (s[i] === "^" || s[i] === "_") {
      const prev = [...out].reverse().find((x) => x.kind !== "ws");
      let j = i + 1;
      while (s[j] === " ") j++;
      let arg: string;
      if (s[j] === "{") {
        const end = closing(s, j, "{", "}");
        if (end < 0) return null;
        const inner = drawn(s.slice(j + 1, end), tally);
        if (inner === null) return null;
        arg = `{${inner}}`;
        j = end + 1;
      } else if (s[j] === "\\") {
        const m = /^\\[A-Za-z]+/.exec(s.slice(j));
        if (!m) return null;
        arg = m[0];
        j += m[0].length;
      } else if (j < s.length) {
        arg = s[j];
        j++;
      } else return null;
      // a mark after a space or at the start stands alone; otherwise it goes with its base
      if (prev && prev === out[out.length - 1]) prev.src += s[i] + arg;
      else out.push({ kind: "other", src: s[i] + arg });
      i = j;
      continue;
    }
    if (s[i] === "{") {
      const end = closing(s, i, "{", "}");
      if (end < 0) return null;
      const inner = parse(s.slice(i + 1, end), tally);
      if (inner === null) return null;
      attach({ kind: "group", src: "", inner, open: "{", close: "}" });
      i = end + 1;
      continue;
    }
    if (s[i] === "(" || s[i] === "[") {
      const close = s[i] === "(" ? ")" : "]";
      const end = closing(s, i, s[i], close);
      if (end < 0) return null;
      const inner = parse(s.slice(i + 1, end), tally);
      if (inner === null) return null;
      attach({ kind: "paren", src: "", inner, open: s[i], close });
      i = end + 1;
      continue;
    }
    if (s[i] === "|") {
      // absolute value bars: a pair with nothing barred inside
      const end = s.indexOf("|", i + 1);
      if (end < 0) return null;
      const inner = parse(s.slice(i + 1, end), tally);
      if (inner === null) return null;
      attach({ kind: "paren", src: "", inner, open: "|", close: "|" });
      i = end + 1;
      continue;
    }
    const left = /^\\left\s*(\(|\[)/.exec(rest);
    if (left) {
      // \left( ... \right): find the matching \right
      let depth = 0;
      let j = i;
      let end = -1;
      while (j < s.length) {
        if (s.startsWith("\\left", j)) depth++;
        else if (s.startsWith("\\right", j) && --depth === 0) {
          end = j;
          break;
        }
        j++;
      }
      const right = end >= 0 ? /^\\right\s*(\)|\])/.exec(s.slice(end)) : null;
      if (!right) return null;
      const inner = parse(s.slice(i + left[0].length, end), tally);
      if (inner === null) return null;
      attach({ kind: "paren", src: "", inner, open: left[0], close: right[0] });
      i = end + right[0].length;
      continue;
    }
    if (s[i] === "\\") {
      const m = /^\\([A-Za-z]+|.)/.exec(rest);
      if (!m) return null;
      const name = m[1];
      let src = m[0];
      let j = i + m[0].length;
      if (name === "%") {
        out.push({ kind: "other", src });
        i = j;
        continue;
      }
      if (name in ARITY) {
        // its arguments go with it; the inside of each is itself drawn (but never words)
        if (name === "sqrt" && s[j] === "[") {
          const end = closing(s, j, "[", "]");
          if (end < 0) return null;
          src += s.slice(j, end + 1);
          j = end + 1;
        }
        for (let a = 0; a < ARITY[name]; a++) {
          while (s[j] === " ") j++;
          if (s[j] !== "{") return null;
          const end = closing(s, j, "{", "}");
          if (end < 0) return null;
          const body = s.slice(j + 1, end);
          if (TEXT_COMMANDS.has(name)) src += `{${body}}`;
          else {
            const inner = drawn(body, tally);
            if (inner === null) return null;
            src += `{${inner}}`;
          }
          j = end + 1;
        }
        // words ("\\text{m}/\\text{s}") are never a side of a fraction
        out.push({ kind: TEXT_COMMANDS.has(name) ? "other" : "atom", src });
        i = j;
        continue;
      }
      const kind: Kind = FUNCTIONS.has(name)
        ? "fn"
        : RELATIONS.has(name)
          ? "rel"
          : OPERATORS.has(name)
            ? "op"
            : name === "div"
              ? "div"
              : /^[A-Za-z]+$/.test(name) && !/^(?:left|right|begin|end)$/.test(name)
                ? "var"
                : "other";
      out.push({ kind, src });
      i = j;
      continue;
    }
    const num = /^\d+(?:\{,\}\d{3})*(?:\.\d+)?|^\.\d+/.exec(rest);
    if (num) {
      out.push({ kind: "num", src: num[0] });
      i += num[0].length;
      continue;
    }
    const c = s[i];
    const kind: Kind = /[A-Za-z\u03c0\u03b8]/.test(c)
      ? "var"
      : /[+\-\u2212*\u00b7\u00d7]/.test(c)
        ? "op"
        : /[=<>\u2264\u2265\u2260]/.test(c)
          ? "rel"
          : c === "/"
            ? "slash"
            : /[,;]/.test(c)
              ? "sep"
              : "other";
    // a prime or factorial hangs on what is before it
    if ((c === "'" || c === "!") && out.length && out[out.length - 1].kind !== "ws") {
      out[out.length - 1].src += c;
      i++;
      continue;
    }
    out.push({ kind, src: c });
    i++;
  }
  return out;
}

function render(items: Item[]): string {
  return items
    .map((x) =>
      x.kind === "group" || x.kind === "paren"
        ? `${x.open}${render(x.inner ?? [])}${x.close}${x.src}`
        : x.src
    )
    .join("");
}

const OPERAND: ReadonlySet<Kind> = new Set(["num", "var", "atom", "group", "paren"]);

/** The inside of one side of a fraction: brackets alone around it go (the bar groups it). */
function side(items: Item[]): string {
  const solid = items.filter((x) => x.kind !== "ws");
  if (
    solid.length === 1 &&
    solid[0].kind === "paren" &&
    !solid[0].src &&
    /\($/.test(solid[0].open ?? "")
  )
    return render(solid[0].inner ?? []).trim();
  if (solid.length === 1 && solid[0].kind === "group" && !solid[0].src)
    return render(solid[0].inner ?? []).trim();
  return render(items).trim();
}

/** Stacks the fractions in one sequence of items, inside brackets and groups first. */
function stack(items: Item[], tally: Tally): Item[] {
  for (const x of items) if (x.inner) x.inner = stack(x.inner, tally);
  const out = [...items];
  const solidBefore = (k: number) => {
    while (out[k]?.kind === "ws") k--;
    return out[k];
  };
  for (let s = 0; s < out.length; s++) {
    if (out[s].kind !== "slash") continue;
    // The top: the things written together just before the slash ("7(1-x)/9" is 7(1-x) over 9,
    // as left-to-right division reads). A space ends it: "3 4/5" keeps the 3 beside the fraction.
    let a = s - 1;
    while (out[a]?.kind === "ws") a--;
    let start = a;
    for (;;) {
      if (start > 0 && OPERAND.has(out[start - 1].kind)) start--;
      else if (
        // "(x-5) (x-9)/(x-2)": a product written with a space is all on top,
        // but "3 4/5" keeps the 3 beside the fraction
        out[start - 1]?.kind === "ws" &&
        OPERAND.has(out[start - 2]?.kind) &&
        !(out[start - 2].kind === "num" && out[start].kind === "num")
      )
        start -= 2;
      else break;
    }
    const before = start > 0 ? out[start - 1] : undefined;
    const beforeSolid = solidBefore(start - 1);
    // The bottom: one thing just after the slash, and nothing written onto it ("1/2x" is unclear).
    let b = s + 1;
    while (out[b]?.kind === "ws") b++;
    let after = b + 1;
    // two side names, "BC/BD": the bottom is the second name too
    const capital = (x: Item | undefined) => x?.kind === "var" && /^[A-Z]$/.test(x.src);
    if (
      start === a - 1 &&
      capital(out[start]) &&
      capital(out[a]) &&
      capital(out[b]) &&
      capital(out[b + 1]) &&
      !OPERAND.has(out[b + 2]?.kind)
    )
      after = b + 2;
    const bottomEnd = after - 1;
    while (out[after]?.kind === "ws") after++;
    const certain =
      a >= 0 &&
      OPERAND.has(out[a].kind) &&
      OPERAND.has(out[b]?.kind) &&
      // what is before the top: nothing, a sign, or something set apart by a space ("\sin x/2" is unclear)
      (before === undefined ||
        ["op", "rel", "sep"].includes(before.kind) ||
        (before.kind === "ws" &&
          (beforeSolid === undefined ||
            ["op", "rel", "sep", ...OPERAND].includes(beforeSolid.kind)))) &&
      (out[after] === undefined || ["op", "rel", "sep"].includes(out[after].kind));
    if (!certain) {
      tally.left++;
      continue;
    }
    const frac: Item = {
      kind: "atom",
      src: `\\frac{${side(out.slice(start, a + 1))}}{${side(out.slice(b, bottomEnd + 1))}}`,
    };
    out.splice(start, bottomEnd - start + 1, frac);
    tally.made++;
    s = start;
  }
  return out;
}

/** A piece of LaTeX with its slashes stacked, or null when it cannot be read for certain. */
function drawn(latex: string, tally: Tally): string | null {
  if (!latex.includes("/")) return latex;
  const items = parse(latex, tally);
  return items === null ? null : render(stack(items, tally));
}

/** One piece of math with its slashes drawn as stacked fractions, and how many were made and
 *  left. When the LaTeX cannot be read for certain it is left as stored (unread counts it). */
export function processLatex(latex: string): { latex: string } & Tally {
  const tally: Tally = { made: 0, left: 0, unread: 0 };
  const out = drawn(latex, tally);
  if (out === null) return { latex, made: 0, left: 0, unread: 1 };
  return { latex: out, ...tally };
}

/** A slash still drawn in this LaTeX, words (\text{km/h}) aside. */
export function slashesDrawn(latex: string): number {
  const bare = latex.replace(/\\(?:text|textrm|textit|textbf|mathrm|operatorname)\{[^{}]*\}/g, "");
  return (bare.match(/\//g) ?? []).length;
}

export function stackFractions(latex: string): string {
  return processLatex(latex).latex;
}

// --- Plain words: "1/2 of the", "x/3 = 5" -------------------------------------------------------

// A side of a plain fraction: a number, then a letter (or π) and brackets, each perhaps with a
// raised or lowered mark ("3x", "17π", "n²", "(s + 13)(s² − 25)", "|x|", "y₂"); or a side name
// ("BC").
const MARKS = "[\u00b2\u00b3\u2070\u00b9\u2074-\u2079\u207b\u2080-\u2089\u00b0]*";
const GROUP = String.raw`(?:\((?:[^()\n]|\([^()\n]*\)){1,40}\)|\[[^[\]\n]{1,30}\]|\|\s?[A-Za-z0-9]{1,3}\s?\|)`;
const SIDE = String.raw`(?:[A-Z]{2}(?![A-Za-z])|(?:\d+(?:\.\d+)?${MARKS})?(?:[A-Za-z\u03c0\u03b8]${MARKS})?(?:${GROUP}${MARKS}){0,2})`;
const PLAIN_FRACTION = String.raw`(?<![\w/.:@])(${SIDE})[ \t]*\/[ \t]*(${SIDE})(?![\w/(.]\w|[\w/(\u00b2\u00b3\u2070\u00b9\u2074-\u2079\u207b\u2080-\u2089\u00b0])`;
// a power written with a caret, its exponent a fraction: "ab^(x/n)"
const PLAIN_POWER = String.raw`(?<![\w^])([A-Za-z0-9]{1,3})\^\(([^()\n]{1,20}\/[^()\n]{1,20})\)`;
const PLAIN = new RegExp(`${PLAIN_POWER}|${PLAIN_FRACTION}`, "g");

const SUPERSCRIPT: Record<string, string> = {
  "\u2070": "0", "\u00b9": "1", "\u00b2": "2", "\u00b3": "3", "\u2074": "4", "\u2075": "5", "\u2076": "6", "\u2077": "7", "\u2078": "8",
  "\u2079": "9", "\u207b": "-",
}; // prettier-ignore
const SUBSCRIPT = "\u2080\u2081\u2082\u2083\u2084\u2085\u2086\u2087\u2088\u2089";
/** Plain math notation as LaTeX: raised and lowered marks, π, degrees, signs. */
function plain(s: string): string {
  return s
    .replace(
      /[\u2070\u00b9\u00b2\u00b3\u2074-\u2079\u207b]+/g,
      (m) => `^{${[...m].map((c) => SUPERSCRIPT[c]).join("")}}`
    )
    .replace(/[\u2080-\u2089]+/g, (m) => `_{${[...m].map((c) => SUBSCRIPT.indexOf(c)).join("")}}`)
    .replace(/\u00b0/g, "^{\\circ}")
    .replace(/\u03c0/g, "\\pi ")
    .replace(/\u03b8/g, "\\theta ")
    .replace(/\u2212/g, "-")
    .replace(/\u00b7/g, "\\cdot ")
    .replace(/\u00d7/g, "\\times ")
    .replace(/\\pi \)/g, "\\pi)")
    .trimEnd();
}

/** What to type ("You can enter 3/2 or 1.5", "Type `y = 3/2x`") stays as it is typed. */
function typed(text: string, at: number): boolean {
  const lead = text.slice(0, at);
  const sentence = lead.split(/[!?\n]|\.\s/).pop() ?? "";
  if (/\b(?:enter|enters|entered|entering|type|types|typed|typing)\b/i.test(sentence)) return true;
  return (lead.match(/`/g) ?? []).length % 2 === 1;
}

/** Is "A/B" in these words certainly math? Words, units, dates and "and/or" are not. */
function plainIsMath(text: string, at: number, whole: string, top: string, bottom: string) {
  const letters = (x: string) => /^[A-Za-z]$/.test(x);
  if (top === "" || bottom === "") return false;
  if (`${top}/${bottom}` === "24/7") return false; // "open 24/7"
  // a mixed number, "2 1/2", stays as written: drawn stacked it would read as 2 times a half
  if (/\d[ \t]+$/.test(text.slice(0, at))) return false;
  const segment = (x: string) => /^[A-Z]{2}$/.test(x);
  // two side names ("BC/BD"), only as a pair
  if (segment(top) || segment(bottom)) return segment(top) && segment(bottom);
  if (/https?:|www\.|\.com|\.org/.test(text)) return false;
  if (typed(text, at)) return false;
  // a unit or a rate after a number ("5 m/s", "60 km/h")
  if (letters(top) && /\d[ \t]*$/.test(text.slice(0, at))) return false;
  // two lone letters ("s/he", "w/o", "m/s") are math only next to a sign: "x/y = 2"
  if (letters(top) && letters(bottom)) {
    const before = text.slice(0, at).trimEnd();
    const after = text.slice(at + whole.length).trimStart();
    return (
      /[=<>\u2264\u2265\u2260+\u2212\-(]$/.test(before) ||
      /^[=<>\u2264\u2265\u2260+\u2212\-)\u00b7\u00d7]/.test(after)
    );
  }
  return true;
}

/**
 * Plain-word fractions in a math question's text become pieces of math ("1/2 of the" draws a
 * stacked one half). Run before the pieces are joined, so "x/3 = 5" ends as one equation.
 */
export function textFractions(segments: MathSegment[]): MathSegment[] {
  if (!segments.some((s) => s.kind === "text" && s.value.includes("/"))) return segments;
  return segments.flatMap<MathSegment>((seg) => {
    if (seg.kind !== "text" || !seg.value.includes("/")) return [seg];
    const out: MathSegment[] = [];
    let cursor = 0;
    for (const m of seg.value.matchAll(PLAIN)) {
      const at = m.index ?? 0;
      const power = m[1] !== undefined;
      if (power ? typed(seg.value, at) : !plainIsMath(seg.value, at, m[0], m[3], m[4])) continue;
      // inside a power typed with a caret on a bracket, "24(2)^(x/6)", the whole power stays
      // as written rather than half drawn
      if (/\^\(?$/.test(seg.value.slice(0, at))) continue;
      if (at > cursor) out.push({ kind: "text", value: seg.value.slice(cursor, at) });
      out.push({
        kind: "inline",
        latex: power ? `${m[1]}^{${plain(m[2])}}` : `${plain(m[3])}/${plain(m[4])}`,
      });
      cursor = at + m[0].length;
    }
    if (cursor === 0) return [seg];
    if (cursor < seg.value.length) out.push({ kind: "text", value: seg.value.slice(cursor) });
    return out;
  });
}

/** Every piece of math with its slashes stacked. */
export function stackSegments(segments: MathSegment[]): MathSegment[] {
  return segments.map((s) => {
    if (s.kind === "text" || !s.latex.includes("/")) return s;
    const latex = stackFractions(s.latex);
    return latex === s.latex ? s : { ...s, latex };
  });
}
