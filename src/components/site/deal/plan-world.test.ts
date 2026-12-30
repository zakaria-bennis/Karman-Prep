// The "Every plan" card over the portal has no site style sheet around it, so plan-world.css copies
// the few rules of the site's frame the cards lean on (the reset, the headline, the numbers, the main
// button) onto .kp-plans. This holds each copy to the site: every property a copy sets must be what
// the site itself ends with for the same thing, read from every site sheet in its load order
// (site-styles.ts), the heavier selector winning, then the later rule. Change the site's button and
// this fails until the copy follows.
import { readdirSync, readFileSync } from "node:fs";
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
  /** Set by a night rule. */
  night: boolean;
}

/** Every declaration the site gives one selector, by day (`.ks`, `.ks.lit`) or at night
 *  (`.ks[data-mode="dark"]`, `.ks.lit[data-mode="dark"]`, on top of the day), resolved by weight and
 *  then order (the sheets are read in load order). The reset (`:where(.ks) *`) weighs nothing. */
function siteGives(part: string, media: string, dark: boolean, reset: boolean) {
  const heads = reset
    ? [{ sel: `:where(.ks)${part}`, weight: 0, night: false }]
    : [
        { sel: `.ks${part}`, weight: 2, night: false },
        { sel: `.ks.lit${part}`, weight: 3, night: false },
        ...(dark
          ? [
              { sel: `.ks[data-mode="dark"]${part}`, weight: 3, night: true },
              { sel: `.ks.lit[data-mode="dark"]${part}`, weight: 4, night: true },
            ]
          : []),
      ];
  const out = new Map<string, Decl>();
  for (const sheet of SHEETS) {
    postcss.parse(read(sheet)).walkRules((r) => {
      if (where(r) !== media) return;
      for (const s of r.selectors.flatMap((x) => expand(norm(x)))) {
        const head = heads.find((h) => s === h.sel);
        if (!head) continue;
        r.walkDecls((d) => {
          const was = out.get(d.prop);
          if (!was || head.weight >= was.weight)
            out.set(d.prop, { value: norm(d.value), weight: head.weight, night: head.night });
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
  const unread: string[] = [];
  postcss.parse(first).walkRules((r) => {
    for (const s of r.selectors) {
      const m = norm(s).match(
        /^(:root:not\(\[data-kp-mode="light"\]\) )?(\.kp-plans|:where\(\.kp-plans\))(.*)$/
      );
      if (!m) {
        // a copy in a form this cannot hold to the site (a day-only one, say) is refused
        if (r.parent?.type !== "atrule" || (r.parent as AtRule).name !== "keyframes")
          unread.push(norm(s));
        continue;
      }
      const decls = new Map<string, string>();
      r.walkDecls((d) => void decls.set(d.prop, norm(d.value)));
      const reset = m[2].startsWith(":where");
      found.push({ selector: norm(s), part: m[3], media: where(r), dark: !!m[1], reset, decls });
    }
  });
  return { found, unread };
}

/** What the portal needs that the site's frame does not set (it sets it elsewhere, or not at all). */
const OWN = new Set([
  // .ks sets these on the page's own element; the card brings them along
  ".kp-plans color-scheme",
  ':root:not([data-kp-mode="light"]) .kp-plans color-scheme',
]);

/** What the site's frame sets that the cards have no use for, left out of the copy on purpose. */
const LEFT_OUT = new Set<string>([
  // the ring that swells once as a page's main button arrives: in the portal the buttons arrive
  // with the card as it slides in, so five rings at once would only be noise
  ".kp-plans .btn::before animation",
]);

describe("the portal's copy of the site's frame (plan-world.css)", () => {
  const { found: list, unread } = copies();

  it("finds the copies, and every one is in a form it can check", () => {
    expect(list.length).toBeGreaterThan(15);
    expect(unread).toEqual([]);
  });

  for (const c of list) {
    it(`${c.media ? `${c.media} ` : ""}${c.selector} matches the site`, () => {
      const site = siteGives(c.part, c.media, c.dark, c.reset);
      // what the copy sets is what the site ends with
      for (const [prop, value] of c.decls) {
        if (OWN.has(`${c.selector} ${prop}`)) continue;
        expect(site.get(prop)?.value, `${prop} on ${c.part || "the frame"}`).toBe(value);
      }
      // and what the site sets there (its night rules only, for a night copy) is in the copy; not for
      // the frame itself, whose page-wide colours and sizes are the site page's own (the ones the
      // cards use are shared, in plan-cards.css)
      for (const [prop, d] of c.part ? site : []) {
        if (c.dark && !d.night) continue;
        if (LEFT_OUT.has(`${c.selector} ${prop}`)) continue;
        expect(
          c.decls.has(prop),
          `${prop} on ${c.part || "the frame"}, missing from the copy`
        ).toBe(true);
      }
    });
  }
});

describe("the plan cards outside the site", () => {
  // the free-trial card once loaded only one of the two, and its main button lost its gold unless the
  // student had come from a page that had loaded the other (2026-12-22)
  const users = (["src/app", "src/components"] as const)
    .flatMap((dir) =>
      readdirSync(path.join(ROOT, dir), { recursive: true, encoding: "utf8" }).map((f) =>
        path.join(dir, f)
      )
    )
    .filter((f) => f.endsWith(".tsx") && !f.includes(".test."))
    .filter((f) => /className=.*kp-plans/.test(read(f)));

  it("are used by the slide-over and the free-trial card", () => {
    expect(users.length).toBeGreaterThanOrEqual(2);
  });

  it.each(users)("%s loads all of their sheets", (f) => {
    const code = read(f);
    expect(code).toContain('import "@/components/site/deal/plan-colors.css";');
    expect(code).toContain('import "@/components/site/deal/plan-cards.css";');
    expect(code).toContain('import "@/components/site/deal/plan-world.css";');
  });
});
