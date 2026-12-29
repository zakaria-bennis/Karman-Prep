// No stylesheet asks :has() about the style attribute. With one such rule anywhere on the page, Chrome looks
// at the whole page again each time any element's inline style changes, and every GSAP animation changes it on
// every frame: one such rule is enough to slow them all.
// Give the element a data mark and ask for that instead (data-nowrap in MathText.tsx).
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import postcss from "postcss";
import { describe, expect, it } from "vitest";

const SRC = join(__dirname, "..");

function stylesheets(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? stylesheets(path) : entry.name.endsWith(".css") ? [path] : [];
  });
}

/** What stands inside each :has(...) of a selector, with the brackets inside it counted. */
function insideHas(selector: string): string[] {
  return [...selector.matchAll(/:has\(/gi)].map((found) => {
    const from = found.index + found[0].length;
    let open = 1;
    let to = from;
    while (to < selector.length && open) {
      if (selector[to] === "(") open++;
      if (selector[to] === ")") open--;
      to++;
    }
    return selector.slice(from, open ? to : to - 1);
  });
}

const readsStyle = (selector: string) =>
  insideHas(selector).some((inside) => /\[\s*style\s*[\]~|^$*=]/i.test(inside));

/** A part of a class name or an id: looked at again each time any element's class or id changes. */
const readsPartOfName = (selector: string) =>
  insideHas(selector).some((inside) => /\[\s*(?:class|id)\s*[\]~|^$*=]/i.test(inside));

function rulesWhere(test: (selector: string) => boolean): string[] {
  return stylesheets(SRC).flatMap((path) => {
    const found: string[] = [];
    postcss.parse(readFileSync(path, "utf8"), { from: path }).walkRules((rule) => {
      for (const selector of rule.selectors)
        if (test(selector))
          found.push(`${relative(SRC, path)}:${rule.source?.start?.line} ${selector}`);
    });
    return found;
  });
}

describe(":has() and the style attribute", () => {
  it.each([
    '.prompt:has([style*="nowrap"])',
    ".prompt:has(.katex, [style])",
    '.mark:has(.check[style*="opacity"]) .chev',
    ".a:not(:has(> .b [ style ^= 'x' ]))",
    ".a:has(:is(.b, :not([STYLE])))",
  ])("sees %s", (selector) => {
    expect(readsStyle(selector)).toBe(true);
  });

  it.each([
    ".prompt:has([data-nowrap])",
    '.body span[style*="pre-wrap"]',
    '.a:has(.b) [style*="--n"]',
    ".a:has([data-style])",
  ])("lets %s be", (selector) => {
    expect(readsStyle(selector)).toBe(false);
  });

  it("is in no stylesheet", () => {
    expect(stylesheets(SRC).length).toBeGreaterThan(50);
    expect(rulesWhere(readsStyle)).toEqual([]);
  });

  it("names the rules that ask :has() about part of a class name or an id, and refuses none", () => {
    const found = rulesWhere(readsPartOfName);
    if (found.length) console.info(`:has() reads part of a class or an id:\n${found.join("\n")}`);
    expect(readsPartOfName('.a:has([class*="b"])')).toBe(true);
  });
});
