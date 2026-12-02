// The company and legal pages (Terms, Privacy, Refunds, Cookies, FAQ, About, Research, Guarantee) put
// all of their text inside `.pg-in` / `.co-in`. Every sheet in this folder loads on every site page,
// so a rule written for one page reaches them all: on 2026-12-01 the payment page hid its own list,
// also named `.co-in`, on narrow screens, and with it the whole text of those pages on phones and
// tablets. No sheet may hide a page's body.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const DIR = join(process.cwd(), "src/app/(site)/styles");
const BODY = /\.(?:co-in|pg-in)$/;

/** Every `selector list { declarations }` in a sheet, whatever it is nested in. */
function rules(css: string): { selectors: string[]; body: string }[] {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const found: { selectors: string[]; body: string }[] = [];
  for (const m of plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    found.push({ selectors: m[1].split(",").map((s) => s.trim()), body: m[2] });
  }
  return found;
}

describe("site styles", () => {
  it("never hide a page's body", () => {
    const hidden: string[] = [];
    for (const file of readdirSync(DIR).filter((f) => f.endsWith(".css"))) {
      for (const rule of rules(readFileSync(join(DIR, file), "utf8"))) {
        if (!/display:\s*none/.test(rule.body)) continue;
        for (const s of rule.selectors) if (BODY.test(s)) hidden.push(`${file}: ${s}`);
      }
    }
    expect(hidden).toEqual([]);
  });

  it("finds a hidden body when there is one", () => {
    const css =
      "@media (max-width: 939px) { .ks .co-sum { gap: 1px } .ks .co-in,\n.ks .x { display: none; } }";
    const hit = rules(css).filter(
      (r) => /display:\s*none/.test(r.body) && r.selectors.some((s) => BODY.test(s))
    );
    expect(hit).toHaveLength(1);
  });
});
