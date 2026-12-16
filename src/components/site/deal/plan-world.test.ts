// The "Every plan" card over the portal has no site style sheet around it, so plan-world.css copies
// the few rules of the site's frame the cards lean on (the reset, the headline, the numbers, the main
// button) onto .kp-plans. This holds each copy to the site: every property a copy sets must be what
// the site itself ends with for the same thing, read from every site sheet in its load order
// (site-styles.ts), the heavier selector winning, then the later rule. Change the site's button and
// this fails until the copy follows.
import { readFileSync } from "node:fs";
import path from "node:path";
import postcss, { type AtRule, type Rule } from "postcss";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../../../..");
const read = (p: string) => readFileSync(path.join(ROOT, p), "utf8");

/** The site's sheets, in the order site-styles.ts loads them. */
const SHEETS = [...read("src/app/(site)/site-styles.ts").matchAll(/^import "(.+\.css)";$/gm)].map(
  ([, p]) =>
    p.startsWith("@/") ? `src/${p.slice(2)}` : path.join("src/app/(site)", p.replace(/^\.\//, ""))
);

/** Where a rule sits: the @media around it, if any. */
const where = (r: Rule) =>
  r.parent?.type === "atrule" ? `@${(r.parent as AtRule).name} ${(r.parent as AtRule).params}` : "";

const norm = (v: string) => v.replace(/\s+/g, " ").replace(/\( /g, "(").replace(/ \)/g, ")").trim();

/** One selector as the plain ones it stands for: `.ks.lit :is(h1, h2)` is `.ks.lit h1` and `.ks.lit h2`. */
const expand = (sel: string): string[] => {
  const m = sel.match(/^(.*):is\(([^()]*)\)(.*)$/);
  return m ? m[2].split(",").flatMap((x) => expand(`${m[1]}${x.trim()}${m[3]}`)) : [sel];
};

interface Decl {
  value: string;
  weight: number;
  order: number;
}

/** Every declaration the site gives one selector, in light (`.ks`, `.ks.lit`) or dark
 *  (`.ks.lit[data-mode="dark"]`, on top of light), resolved by weight and then order. The reset
 *  (`:where(.ks) *`) weighs nothing. */
function siteGives(part: string, media: string, dark: boolean, reset: boolean) {
  const heads = reset
    ? [{ sel: `:where(.ks)${part}`, weight: 0 }]
    : [
        { sel: `.ks${part}`, weight: 2 },
        { sel: `.ks.lit${part}`, weight: 3 },
        ...(dark ? [{ sel: `.ks.lit[data-mode="dark"]${part}`, weight: 4 }] : []),
      ];
  const out = new Map<string, Decl>();
  let order = 0;
  for (const sheet of SHEETS) {
    postcss.parse(read(sheet)).walkRules((r) => {
      order += 1;
      if (where(r) !== media) return;
      for (const s of r.selectors.flatMap((x) => expand(norm(x)))) {
        const head = heads.find((h) => s === h.sel);
        if (!head) continue;
        r.walkDecls((d) => {
          const was = out.get(d.prop);
          if (!was || head.weight >= was.weight)
            out.set(d.prop, { value: norm(d.value), weight: head.weight, order });
        });
      }
    });
  }
  return out;
}

/** The copies: each `.kp-plans …` rule (and its dark form) in plan-world.css's first part. */
function copies() {
  const css = read("src/components/site/deal/plan-world.css");
  const first = css.slice(0, css.indexOf("/* ---------- the fox"));
  const found: {
    selector: string;
    part: string;
    media: string;
    dark: boolean;
    reset: boolean;
    decls: Map<string, string>;
  }[] = [];
  postcss.parse(first).walkRules((r) => {
    for (const s of r.selectors) {
      const m = norm(s).match(
        /^(:root:not\(\[data-kp-mode="light"\]\) )?(\.kp-plans|:where\(\.kp-plans\))(.*)$/
      );
      if (!m) continue;
      const decls = new Map<string, string>();
      r.walkDecls((d) => void decls.set(d.prop, norm(d.value)));
      const reset = m[2].startsWith(":where");
      found.push({ selector: norm(s), part: m[3], media: where(r), dark: !!m[1], reset, decls });
    }
  });
  return found;
}

/** What the portal needs that the site's frame does not set (it sets it elsewhere, or not at all). */
const OWN = new Set([
  // .ks sets these on the page's own element; the card brings them along
  ".kp-plans color-scheme",
  ':root:not([data-kp-mode="light"]) .kp-plans color-scheme',
]);

describe("the portal's copy of the site's frame (plan-world.css)", () => {
  const list = copies();

  it("finds the copies", () => {
    expect(list.length).toBeGreaterThan(15);
  });

  for (const c of list) {
    it(`${c.media ? `${c.media} ` : ""}${c.selector} matches the site`, () => {
      const site = siteGives(c.part, c.media, c.dark, c.reset);
      for (const [prop, value] of c.decls) {
        if (OWN.has(`${c.selector} ${prop}`)) continue;
        expect(site.get(prop)?.value, `${prop} on ${c.part || "the frame"}`).toBe(value);
      }
    });
  }
});
