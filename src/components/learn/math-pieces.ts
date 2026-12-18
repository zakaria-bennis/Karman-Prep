// One equation, one piece of math (founder, 2026-12-17: "copy to calculator ... copies the entire
// equation ... not copyable in chunks"). Much of the bank stores an equation as several math spans
// with plain text between or beside them: "\(y\) = 42\(x\) + 6", "5(\(x\) + 4) = 4(\(x\) + 4)",
// "f(x) = \(\sqrt{x^2 - 12}\)". Drawn as it is stored, each span is its own piece of math with its
// own calculator button, and the plain parts are not math at all. This joins such a run into ONE
// inline math segment, so it is drawn as one piece and copies whole. Display only: the stored text
// is never changed. An equation inside a sentence stays inside the sentence; a run that fills a
// line of its own is an equation line (equation-lines.ts), drawn centered like the others.

import type { MathSegment } from "./math-segments";

/** Stands for one inline math span inside the text being scanned (never in stored text). */
const SPAN = "\uE000";

type Kind =
  | "ws"
  | "span"
  | "num"
  | "var"
  | "fn"
  | "op"
  | "rel"
  | "post"
  | "lp"
  | "rp"
  | "comma"
  | "stop";
type Token = {
  kind: Kind;
  text: string;
  latex?: string;
  sourceFunction?: true;
  /** A name written straight before a bracket: a function call, "f(x)". */
  call?: true;
};

// Short words that are prose, never a product of two variables (as in equation-lines.ts).
const PROSE_WORDS = new Set([
  "is", "of", "in", "at", "to", "or", "an", "if", "be", "by", "on", "as", "so", "it", "we", "no",
  "do", "up", "my", "me", "he", "us", "am",
]); // prettier-ignore
const FUNCTION_WORDS = new Set(["sin", "cos", "tan", "log", "ln"]);

const TOKEN =
  /[ \t]+|\uE000|\d+(?:,\d{3}(?!\d))*(?:\.\d+)?|[A-Za-z]+|[+\-−×·÷/]|[=<>≤≥≠]|[²³%]|\(|\)|,|[\s\S]/g;

function tokenize(src: string, spans: Token[]): Token[] {
  const out: Token[] = [];
  let spanAt = 0;
  for (const [text] of src.matchAll(TOKEN)) {
    if (text === SPAN) {
      out.push(spans[spanAt++]);
      continue;
    }
    // "tanA" is the tangent of angle A
    const angle = /^(sin|cos|tan)([A-Z])$/.exec(text);
    if (angle) {
      out.push({ kind: "fn", text: angle[1] }, { kind: "var", text: angle[2] });
      continue;
    }
    let kind: Kind;
    if (/^[ \t]+$/.test(text)) kind = "ws";
    else if (/^\d/.test(text)) kind = "num";
    else if (/^[A-Za-z]+$/.test(text))
      kind = FUNCTION_WORDS.has(text)
        ? "fn"
        : text.length === 1 || (text.length === 2 && !PROSE_WORDS.has(text.toLowerCase()))
          ? "var"
          : "stop";
    else if (/^[+\-−×·÷/]$/.test(text)) kind = "op";
    else if (/^[=<>≤≥≠]$/.test(text)) kind = "rel";
    else if (/^[²³%]$/.test(text)) kind = "post";
    else if (text === "(") kind = "lp";
    else if (text === ")") kind = "rp";
    else if (text === ",") kind = "comma";
    else kind = "stop"; // a line break, a full stop, a dollar sign, a word: the run ends there
    out.push({ kind, text });
  }
  out.forEach((t, i) => {
    if (t.kind === "var" && out[i + 1]?.kind === "lp") t.call = true;
  });
  return out;
}

const startsOperand = (t: Token) => ["num", "var", "span", "lp", "fn"].includes(t.kind);
const endsOperand = (t: Token) => ["num", "var", "span", "rp", "post"].includes(t.kind);
/** Letters that read as a word or a call, not one variable: "th", "kx", "f(x)", "sin". */
const isWord = (t: Token) =>
  t.kind === "fn" || (t.kind === "var" && (t.text.length > 1 || t.call === true));
const isSign = (t: Token) => t.kind === "op" && /^[+\-−]$/.test(t.text);

/** May token `b` follow token `a` inside one equation, with or without space between them? */
function joins(a: Token, b: Token, spaced: boolean): boolean {
  if (!spaced && numbersTouch(a, b)) return false;
  if (b.kind === "post") return !spaced && endsOperand(a);
  if (a.kind === "fn") return startsOperand(b) && b.kind !== "fn";
  // A word run onto math ("\(n\)th", "\(y\)f(x)") is not one equation.
  if (!spaced && ((a.kind === "span" && isWord(b)) || (isWord(a) && b.kind === "span")))
    return false;
  if (endsOperand(a)) {
    if (startsOperand(b)) return !spaced; // "42x", "f(x)", ")(" ; "3 x" is two things
    return ["op", "rel", "rp", "comma"].includes(b.kind);
  }
  // a is an operator, a relation, an opening bracket or a comma
  if (startsOperand(b)) return true;
  return isSign(b);
}

const lastChar = (t: Token) => (t.latex ?? t.text).trim().slice(-1);
const firstChar = (t: Token) => (t.latex ?? t.text).trim().charAt(0);
/** Neighbours with no space between them where a number would run into a number. */
function numbersTouch(a: Token | undefined, b: Token | undefined): boolean {
  if (!a || !b || !/\d/.test(lastChar(a))) return false;
  // a full stop after a number ends a sentence; only math can start with a decimal point
  return b.latex !== undefined ? /[\d.]/.test(firstChar(b)) : /\d/.test(firstChar(b));
}

/** The widest stretch of tokens around `anchor` that reads as one equation or expression. */
function widestRun(tokens: Token[], anchor: number): [number, number] | null {
  // Words, line breaks and other text end the run; so does a pair of neighbours that cannot join.
  const nextSolid = (i: number, step: 1 | -1) => {
    let j = i + step;
    while (tokens[j]?.kind === "ws") j += step;
    return j;
  };
  const solid = (i: number) => tokens[i] !== undefined && tokens[i].kind !== "stop";
  let lo = anchor;
  for (let j = nextSolid(lo, -1); solid(j); j = nextSolid(lo, -1)) {
    if (!joins(tokens[j], tokens[lo], j !== lo - 1)) break;
    lo = j;
  }
  let hi = anchor;
  for (let j = nextSolid(hi, 1); solid(j); j = nextSolid(hi, 1)) {
    if (!joins(tokens[hi], tokens[j], j !== hi + 1)) break;
    hi = j;
  }
  if (lo === anchor && hi === anchor) return null;
  // Two numbers stored touching ("1,400\(0.5^x\)") cannot be read: leave that run as stored.
  if (numbersTouch(tokens[lo - 1], tokens[lo]) || numbersTouch(tokens[hi], tokens[hi + 1]))
    return null;
  const starts: number[] = [];
  const ends: number[] = [];
  for (let i = lo; i <= anchor; i++) {
    const t = tokens[i];
    if (t.kind === "ws") continue;
    if (startsOperand(t) || (isSign(t) && i < anchor)) starts.push(i);
  }
  for (let i = hi; i >= anchor; i--)
    if (tokens[i].kind !== "ws" && endsOperand(tokens[i])) ends.push(i);
  let best: [number, number] | null = null;
  for (const s of starts)
    for (const e of ends) {
      if (best && e - s <= best[1] - best[0]) continue;
      if (balanced(tokens, s, e)) best = [s, e];
    }
  if (!best || (best[0] === anchor && best[1] === anchor)) return null;
  // Brackets around one span ("(\\(\\text{kWh}\\))") are not an equation: nothing to join.
  const inside = tokens
    .slice(best[0], best[1] + 1)
    .filter((t) => !["ws", "lp", "rp"].includes(t.kind));
  if (inside.length === 1) return null;
  // A list of numbers ("n = 1, 2, 3") is not one equation: leave it as it is stored.
  const before = nextSolid(best[0], -1);
  const after = nextSolid(best[1], 1);
  const listy = (edge: number, comma: number, step: 1 | -1) =>
    tokens[edge].kind === "num" &&
    tokens[comma]?.kind === "comma" &&
    tokens[nextSolid(comma, step)]?.kind === "num";
  if (listy(best[1], after, 1) || listy(best[0], before, -1)) return null;
  return best;
}

/** Brackets close in order and every comma sits inside a bracket (a pair, not a list). */
function balanced(tokens: Token[], s: number, e: number): boolean {
  let depth = 0;
  for (let i = s; i <= e; i++) {
    const k = tokens[i].kind;
    if (k === "lp") depth++;
    else if (k === "rp" && --depth < 0) return false;
    else if (k === "comma" && depth < 1) return false;
  }
  return depth === 0;
}

const OP_LATEX: Record<string, string> = {
  "−": "-",
  "×": "\\times ",
  "·": "\\cdot ",
  "÷": "\\div ",
  "≤": "\\le ",
  "≥": "\\ge ",
  "≠": "\\ne ",
  "²": "^{2}",
  "³": "^{3}",
  "%": "\\%",
};

/** The tokens of one run as LaTeX. */
function runLatex(tokens: Token[]): string {
  let out = "";
  for (const t of tokens) {
    const piece =
      t.latex !== undefined
        ? t.latex
        : t.kind === "fn"
          ? `\\${t.text} `
          : t.kind === "num"
            ? t.text.replace(/,/g, "{,}")
            : t.kind === "ws"
              ? " "
              : (OP_LATEX[t.text] ?? t.text);
    // "\pi" then "r" must not run together into "\pir"
    if (/\\[A-Za-z]+$/.test(out) && /^[A-Za-z]/.test(piece)) out += " ";
    out += piece;
  }
  return out.replace(/\s+/g, " ").trim();
}

/**
 * Joins math spans and the plain math around them into one inline segment per equation or
 * expression. With `equationLines`, a joined run that fills a line of its own becomes an equation
 * line (a block). `atLineStart` / `atLineEnd` say whether the text starts or ends a line.
 */
export function joinMathPieces(
  segments: MathSegment[],
  { equationLines = false, atLineStart = true, atLineEnd = true } = {}
): MathSegment[] {
  if (!segments.some((s) => s.kind === "inline")) return segments;
  const out: MathSegment[] = [];
  // Blocks are lines of their own: a stretch between them is joined on its own.
  let stretch: MathSegment[] = [];
  const flush = (last: boolean) => {
    if (stretch.length)
      out.push(
        ...joinStretch(stretch, {
          equationLines,
          atLineStart: out.length === 0 ? atLineStart : true,
          atLineEnd: last ? atLineEnd : true,
        })
      );
    stretch = [];
  };
  segments.forEach((s) => {
    if (s.kind === "block") {
      flush(false);
      out.push(s);
    } else stretch.push(s);
  });
  flush(true);
  return out;
}

function joinStretch(
  segments: MathSegment[],
  opts: { equationLines: boolean; atLineStart: boolean; atLineEnd: boolean }
): MathSegment[] {
  if (!segments.some((s) => s.kind === "inline")) return segments;
  const spans: Token[] = [];
  let src = "";
  for (const s of segments) {
    if (s.kind === "text") src += s.value.replaceAll(SPAN, " ");
    else if (s.kind === "inline") {
      src += SPAN;
      // an exponent stored alone ("(x + 12)\(^3\)") hangs on what comes before it
      const post = /^\s*[\^_]/.test(s.latex);
      spans.push({
        kind: post ? "post" : "span",
        text: SPAN,
        latex: s.latex,
        sourceFunction: s.sourceFunction,
      });
    }
  }
  const tokens = tokenize(src, spans);
  const runs: [number, number][] = [];
  tokens.forEach((t, i) => {
    if (t.text !== SPAN || runs.some(([s, e]) => i >= s && i <= e)) return;
    const run = widestRun(tokens, i);
    if (run) runs.push(run);
  });
  if (!runs.length) return segments;

  // Rebuild: text between runs stays text, each run is one inline (or line) segment.
  const out: MathSegment[] = [];
  const pushText = (value: string) => {
    if (!value) return;
    const last = out[out.length - 1];
    if (last?.kind === "text") last.value += value;
    else out.push({ kind: "text", value });
  };
  const pushToken = (t: Token) => {
    if (t.text !== SPAN) pushText(t.text);
    else
      out.push(
        t.sourceFunction
          ? { kind: "inline", latex: t.latex ?? "", sourceFunction: true }
          : { kind: "inline", latex: t.latex ?? "" }
      );
  };
  let i = 0;
  for (const [s, e] of runs.sort((a, b) => a[0] - b[0])) {
    for (; i < s; i++) pushToken(tokens[i]);
    const latex = runLatex(tokens.slice(s, e + 1));
    const prev = out[out.length - 1];
    const lineStart =
      prev?.kind === "block"
        ? true
        : prev === undefined || (out.length === 1 && prev.kind === "text" && !prev.value.trim())
          ? opts.atLineStart
          : prev.kind === "text" && /\n[ \t]*$/.test(prev.value);
    let next = e + 1;
    while (tokens[next]?.kind === "ws") next++;
    const lineEnd = next >= tokens.length ? opts.atLineEnd : tokens[next].text === "\n";
    if (opts.equationLines && lineStart && lineEnd) {
      // alone on its line: an equation line, which takes the line breaks around it
      if (prev?.kind === "text") {
        prev.value = prev.value.replace(/\n?[ \t]*$/, "");
        if (!prev.value) out.pop();
      }
      out.push({ kind: "block", latex });
      i = next < tokens.length ? next + 1 : next;
      continue;
    }
    out.push({ kind: "inline", latex });
    i = e + 1;
  }
  for (; i < tokens.length; i++) pushToken(tokens[i]);
  return out;
}
