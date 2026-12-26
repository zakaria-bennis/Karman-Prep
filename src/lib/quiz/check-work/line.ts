// One line of a student's math, as something that can be tried with numbers. The reading is the
// calculator's own (parseLatex and compileExpression), so what the calculator understands is understood here.
// Server only: the calculator's code is heavy, and a student's page must not load it for this.
import "server-only";
import { NO_DEADLINE } from "@/lib/calculator/core/deadline";
import { compileExpression, type CompileScope } from "@/lib/calculator/core/eval/compile";
import { numberValue } from "@/lib/calculator/core/eval/values";
import type { Node } from "@/lib/calculator/core/latex/ast";
import { parseLatex } from "@/lib/calculator/core/latex";

export type At = Record<string, number>;
type Num = (at: At) => number;
export type Sign = "=" | "<" | ">" | "<=" | ">=";
/** left − right, and how the two are said to compare. */
export type Side = { at: Num; letters: string[]; bare: boolean };
export type Link = { sign: Sign; gap: Num; left: Num; right: Num; sides: [Side, Side] };
export type Line = {
  latex: string;
  letters: string[];
  links: Link[];
  /** The whole line when it compares nothing: 2(x+3). */
  value: Num | null;
  /** Its first and last parts, which a line under it that starts with "=" goes on from. */
  starts: Side;
  ends: Side;
  /** How far off a rounded number may be: 8.66 for √75. */
  slack: number;
};

const SCOPE: CompileScope = {
  functions: new Map(),
  values: new Map(),
  settings: { angleMode: "degrees", complex: false },
};

function lettersOf(node: unknown, into = new Set<string>()): Set<string> {
  if (Array.isArray(node)) node.forEach((n) => lettersOf(n, into));
  else if (node && typeof node === "object") {
    const n = node as Partial<Node> & { name?: string };
    if (n.kind === "id" && n.name) into.add(n.name);
    for (const [k, v] of Object.entries(node)) if (k !== "span") lettersOf(v, into);
  }
  return into;
}

function numeric(tree: Node): Num {
  const run = compileExpression(tree, SCOPE);
  return (at) => {
    const v = run(
      Object.fromEntries(Object.entries(at).map(([k, n]) => [k, numberValue(n)])),
      NO_DEADLINE
    );
    return v.type === "number" ? v.value : NaN;
  };
}

/** A side or an angle by its points is one thing, not a product: AB, and the same as BA. */
const named = (latex: string) =>
  latex
    .replace(/\\overline\s*\{([^}]*)\}/g, "$1")
    .replace(/m?\s*\\angle\s*\{?([A-Z]{1,3})\}?(?![A-Za-z])/g, (_, p: string) => {
      const same = p.length === 3 && p[0] > p[2] ? p[2] + p[1] + p[0] : p;
      return `q_{${same}}`;
    })
    .replace(/(?<![A-Za-z\\{])([A-Z])([A-Z])(?![A-Za-z}])/g, (_, a: string, b: string) =>
      a < b ? `s_{${a}${b}}` : `s_{${b}${a}}`
    );

/** As a student writes it: 1,980 for 1980, and degree signs left out of the sums. */
const plain = (latex: string) =>
  latex
    .replace(/\{,\}/g, ",")
    .replace(/(\d),(?=\d{3}(?!\d))/g, "$1")
    .replace(/\^\{?\\circ\}?|°/g, "")
    .replace(/(\d+(?:\.\d+)?)\s*\\?%/g, "($1/100)")
    .replace(/(?<!\\left|\\right)\|([^|]+)\|/g, "\\left|$1\\right|")
    // ~ for = is a habit from the calculator; between two shapes it means similar
    .replace(/^([^=<>]*[^=<>\sA-Z]\s*)(?:\\sim(?![a-z])|~)(?=[^=<>]*$)/, "$1=")
    .replace(/[.,;:]\s*$/, "");

/** Null when the line is words, a function's name, or anything else that cannot be tried. */
export function readLine(written: string): Line | null {
  const latex = named(plain(written));
  // an angle in radians, or a line that only carries on the one above
  if (/^\s*[+*]|^\s*\\cdot/.test(latex)) return null;
  if (/\\pi/.test(latex) && /\\(sin|cos|tan)|\\circ|°/.test(written)) return null;
  // p(0) = 204 is a value of a function, whatever its letter
  if (/(?<![A-Za-z\\])[A-Za-z]\s*(\\left)?\(\s*-?[\d.]+\s*(\\right)?\)/.test(latex)) return null;
  if (/\b[fgh]\s*(\\left)?\(|\\text|\\approx|\\pm|\\Rightarrow|\\triangle/.test(latex)) return null;
  const read = parseLatex(latex);
  if (!read.ok) return null;
  const decimals = Math.max(0, ...[...latex.matchAll(/\.(\d+)/g)].map((m) => m[1].length));
  const base = {
    latex,
    letters: [...lettersOf(read.tree)].sort(),
    slack: decimals ? 10 ** -decimals : 0,
  };
  try {
    const side = (tree: Node): Side => ({
      at: numeric(tree),
      letters: [...lettersOf(tree)].sort(),
      bare: tree.kind === "num" || (tree.kind === "neg" && tree.arg.kind === "num"),
    });
    if (read.tree.kind !== "rel") {
      const all = side(read.tree);
      return { ...base, links: [], value: all.at, starts: all, ends: all };
    }
    const { ops, operands } = read.tree;
    const parts = operands.map(side);
    const sides = parts.map((p) => p.at);
    const links = ops.map((sign, i): Link => {
      const [left, right] = [sides[i], sides[i + 1]];
      return {
        sign,
        left,
        right,
        sides: [parts[i], parts[i + 1]],
        gap: (at) => left(at) - right(at),
      };
    });
    return { ...base, links, value: null, starts: parts[0], ends: parts[parts.length - 1] };
  } catch {
    return null;
  }
}
