// Tailwind's hover: and active: classes only work inside a string. Two slips this test exists for
// (PR 510, 2026-12-09): a class pasted after a template's closing brace (`... active:text-ivory"}`),
// which matches no rule, and a second active:scale-[...] next to the first, where the later one
// silently wins and the press grows instead of shrinking.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(__dirname, "..");

/** Never changed here without the founder (CLAUDE.md), so not checked. */
const SKIPPED_DIRS = ["components/calculator"];

const VARIANT_TOKEN = /(?<![\w-])((?:[a-z0-9-]+:)*?)(?:group-|peer-)?(?:hover|active):[^\s"'`{}]+/g;

function sources(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (SKIPPED_DIRS.includes(relative(SRC, path))) continue;
    if (entry.isDirectory()) sources(path, out);
    else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) out.push(path);
  }
  return out;
}

type Piece = { start: number; end: number; text: string; template: boolean };

/**
 * The string pieces of a TS/TSX file: '...', "..." and the literal parts of `...` (the code inside
 * ${...} is scanned as code). Comments are skipped. JSX text is not a string; a class never sits there.
 */
function stringPieces(src: string): Piece[] {
  const pieces: Piece[] = [];
  const templateDepth: number[] = []; // brace depth at which each open ${ returns to its template
  let depth = 0;
  let i = 0;
  const readTemplate = () => {
    // i is just past a backtick or a closing } of ${...}
    const start = i;
    while (i < src.length) {
      const c = src[i];
      if (c === "\\") {
        i += 2;
        continue;
      }
      if (c === "`") {
        pieces.push({ start, end: i, text: src.slice(start, i), template: true });
        i++;
        return;
      }
      if (c === "$" && src[i + 1] === "{") {
        pieces.push({ start, end: i, text: src.slice(start, i), template: true });
        i += 2;
        templateDepth.push(depth);
        depth++;
        return;
      }
      i++;
    }
  };
  while (i < src.length) {
    const c = src[i];
    if (c === "/" && src[i + 1] === "/") {
      while (i < src.length && src[i] !== "\n") i++;
    } else if (c === "/" && src[i + 1] === "*") {
      const close = src.indexOf("*/", i + 2);
      i = close < 0 ? src.length : close + 2;
    } else if (c === '"' || c === "'") {
      const start = ++i;
      while (i < src.length && src[i] !== c && src[i] !== "\n") i += src[i] === "\\" ? 2 : 1;
      pieces.push({ start, end: i, text: src.slice(start, i), template: false });
      i++;
    } else if (c === "`") {
      i++;
      readTemplate();
    } else if (c === "{") {
      depth++;
      i++;
    } else if (c === "}") {
      depth--;
      i++;
      if (templateDepth.length && templateDepth[templateDepth.length - 1] === depth) {
        templateDepth.pop();
        readTemplate();
      }
    } else {
      i++;
    }
  }
  return pieces;
}

const CSS_RULE = /[^\s{}]\s*\{[^{}]*:[^{}]*\}/;

const FAMILIES = ["scale", "bg", "text", "border", "opacity", "ring", "shadow", "translate"];

/** "dark:active:bg-gold/15" -> "dark:active:|bg"; null when the utility is not in a tracked family. */
function familyKey(token: string): string | null {
  const at = token.lastIndexOf(":");
  const chain = token.slice(0, at + 1);
  const utility = token.slice(at + 1).replace(/^-/, "");
  const family = FAMILIES.find((f) => utility === f || utility.startsWith(`${f}-`));
  if (!family) return null;
  // text-sm and border-2 set size, not color: a different family from text-ivory and border-gold
  if (family === "text" && /^text-(xs|sm|base|lg|[2-9]?xl|\[\d)/.test(utility))
    return `${chain}|text-size`;
  if (family === "border" && /^border(-[xytrbl])?(-\d+)?$/.test(utility))
    return `${chain}|border-width`;
  return `${chain}|${family}`;
}

const lineOf = (src: string, at: number) => src.slice(0, at).split("\n").length;

function findSlips() {
  const outside: string[] = [];
  const braces: string[] = [];
  const twice: string[] = [];
  for (const file of sources(SRC)) {
    const src = readFileSync(file, "utf8");
    if (!/(hover|active):/.test(src)) continue;
    const name = relative(SRC, file);
    const pieces = stringPieces(src);
    const inString = (at: number) => pieces.some((p) => at >= p.start && at < p.end);
    for (const m of src.matchAll(VARIANT_TOKEN)) {
      if (!inString(m.index!)) outside.push(`${name}:${lineOf(src, m.index!)} ${m[0]}`);
    }
    for (const p of pieces) {
      const tokens = p.text.match(VARIANT_TOKEN);
      // a style sheet in a string (a:hover{...}) is CSS, not a list of classes
      if (!tokens || CSS_RULE.test(p.text)) continue;
      if (/["'{}]/.test(p.text))
        braces.push(`${name}:${lineOf(src, p.start)} ${p.text.trim().slice(-60)}`);
      const seen = new Map<string, string>();
      for (const t of tokens) {
        const key = familyKey(t);
        if (!key) continue;
        const before = seen.get(key);
        if (before && before !== t) twice.push(`${name}:${lineOf(src, p.start)} ${before} + ${t}`);
        seen.set(key, t);
      }
    }
  }
  return { outside, braces, twice };
}

describe("Tailwind hover: and active: classes", () => {
  const { outside, braces, twice } = findSlips();

  it("sit inside a string, never in code after a closing quote or brace", () => {
    expect(outside).toEqual([]);
  });

  it("share no class string with a quote or a brace", () => {
    expect(braces).toEqual([]);
  });

  it("set each utility once per state in a class string", () => {
    expect(twice).toEqual([]);
  });
});
