// A :hover style lives inside @media (hover: hover) and (pointer: fine). On a phone or tablet, Safari
// keeps :hover on the last thing a finger touched, so an ungated hover leaves a lit box behind after a
// tap (admin Today's Money figure, seen in iOS Safari on 2026-12-09). A finger's feedback is :active.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import postcss, { type AtRule, type Node } from "postcss";
import { describe, expect, it } from "vitest";

const SRC = join(__dirname, "..");

/** Never changed here without the founder (CLAUDE.md), so not checked. */
const SKIPPED_DIRS = ["components/calculator"];

/** Known ungated hovers, by file and selector, each with the reason it may stay for now. */
const ALLOWED: Record<string, { selectors: string[]; why: string }> = {
  "app/auth/cabin-fields.css": {
    selectors: [".ks .cb .cl-formButtonPrimary:hover"],
    why: "sets the button's resting fill on hover, so Clerk's own hover color never sticks after a tap",
  },
  "app/dev/world/world.module.css": {
    selectors: [".btn:hover"],
    why: "PR 469 deletes this dev page; drop this entry when it merges",
  },
  // The four below sit inside @media (hover: hover) but lack (pointer: fine). They are the quiz's
  // play layer and its pen tools, which the pinch-crash work is changing; add (pointer: fine) there
  // when that work lands, then drop these entries.
  "app/dashboard/student/_portal/play/challengeResults.module.css": {
    selectors: [".results .x:hover", ".results .leave:hover"],
    why: "pinch-crash files (play/); gated by (hover: hover) only for now",
  },
  "app/dashboard/student/_portal/play/go.module.css": {
    selectors: [".go:hover"],
    why: "pinch-crash files (play/); gated by (hover: hover) only for now",
  },
  "components/learn/quiz-shell/annotate.module.css": {
    selectors: [".act:hover"],
    why: "pinch-crash files (AnnotationLayer); gated by (hover: hover) only for now",
  },
  "components/learn/quiz-shell/ink.module.css": {
    selectors: [".ink:hover .inkDot", ".clear:not(:disabled):hover", ".act:not(:disabled):hover"],
    why: "pinch-crash files (InkLayer); gated by (hover: hover) only for now",
  },
};

function styleSheets(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) styleSheets(path, out);
    else if (entry.name.endsWith(".css")) out.push(path);
  }
  return out;
}

/**
 * Gated: the @media queries around the rule ask for (hover: hover) and (pointer: fine), in one query
 * or split between nested ones (the student rail: its width query holds a (pointer: fine) block).
 * A query with not, or, or a comma around it fails: it can let a touch screen in.
 */
const gated = (node: Node) => {
  let hover = false;
  let fine = false;
  for (let p = node.parent; p; p = p.parent) {
    if (p.type !== "atrule" || (p as AtRule).name !== "media") continue;
    const q = (p as AtRule).params;
    if (/(^|[\s(])(not|or)\s/.test(q) || q.includes(",")) return false;
    if (/(^|[\s(])\(hover:\s*hover\)/.test(q)) hover = true;
    if (/\(pointer:\s*fine\)/.test(q)) fine = true;
  }
  return hover && fine;
};

/** Every selector with :hover outside the hover gate, as "file: selector". */
function ungatedHovers(sheets: string[]): string[] {
  const found: string[] = [];
  for (const file of sheets) {
    const name = relative(SRC, file);
    if (SKIPPED_DIRS.some((d) => name.startsWith(d))) continue;
    const allowed = ALLOWED[name]?.selectors ?? [];
    postcss.parse(readFileSync(file, "utf8")).walkRules((rule) => {
      if (!rule.selector.includes(":hover") || gated(rule)) return;
      for (const s of rule.selectors)
        if (s.includes(":hover") && !allowed.includes(s.replace(/\s+/g, " ")))
          found.push(`${name}: ${s}`);
    });
  }
  return found;
}

describe("hover styles", () => {
  const sheets = styleSheets(SRC);

  it("finds the style sheets", () => {
    expect(sheets.length).toBeGreaterThan(50);
  });

  it("puts every :hover in a style sheet inside @media (hover: hover) and (pointer: fine)", () => {
    expect(ungatedHovers(sheets)).toEqual([]);
  });

  it("catches a new ungated hover, and passes the gated one", () => {
    const check = (css: string) => {
      const found: string[] = [];
      postcss.parse(css).walkRules((r) => {
        if (r.selector.includes(":hover") && !gated(r)) found.push(r.selector);
      });
      return found;
    };
    expect(check(".a:hover { color: red; }")).toEqual([".a:hover"]);
    expect(
      check("@media (prefers-reduced-motion: reduce) { .a:hover { transform: none; } }")
    ).toEqual([".a:hover"]);
    expect(check("@media (hover: hover) and (pointer: fine) { .a:hover { color: red; } }")).toEqual(
      []
    );
    expect(
      check("@media (hover: hover) { @media (pointer: fine) { .a:hover { color: red; } } }")
    ).toEqual([]);
    expect(check("@media (hover: hover) { .a:hover { color: red; } }")).toEqual([".a:hover"]);
    expect(check("@media (any-hover: hover) and (pointer: fine) { .a:hover { x: y; } }")).toEqual([
      ".a:hover",
    ]);
    expect(check("@media not (hover: hover) and (pointer: fine) { .a:hover { x: y; } }")).toEqual([
      ".a:hover",
    ]);
    expect(
      check("@media (hover: hover) and (pointer: fine), (min-width: 1px) { .a:hover { x: y; } }")
    ).toEqual([".a:hover"]);
    expect(check("@media (hover: hover) or (pointer: fine) { .a:hover { x: y; } }")).toEqual([
      ".a:hover",
    ]);
  });
});
