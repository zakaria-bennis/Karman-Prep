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
  "app/tutor/_portal/tutor.module.css": {
    selectors: [
      "button.row:hover",
      "a.row:hover",
      ".tutor .go:hover",
      ".tutor .soft:hover",
      ".tutor .plain:hover",
      ".x:hover",
      ".planTools button:hover:not(:disabled)",
    ],
    why: "draft PR 470 gates these; drop this entry when it merges",
  },
  "app/dev/world/world.module.css": {
    selectors: [".btn:hover"],
    why: "PR 469 deletes this dev page; drop this entry when it merges",
  },
};

function moduleSheets(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) moduleSheets(path, out);
    else if (entry.name.endsWith(".module.css")) out.push(path);
  }
  return out;
}

const gated = (node: Node) => {
  for (let p = node.parent; p; p = p.parent)
    if (
      p.type === "atrule" &&
      (p as AtRule).name === "media" &&
      /hover\s*:\s*hover/.test((p as AtRule).params)
    )
      return true;
  return false;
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
  const sheets = moduleSheets(SRC);

  it("finds the style sheets", () => {
    expect(sheets.length).toBeGreaterThan(50);
  });

  it("puts every :hover in a *.module.css inside @media (hover: hover) and (pointer: fine)", () => {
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
  });
});
