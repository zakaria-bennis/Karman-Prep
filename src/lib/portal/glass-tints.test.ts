import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_TINT,
  GLASS_BASE,
  TINTS,
  TINT_IDS,
  TINT_PRICE,
  TINT_VARS,
  activeTint,
  ownsTint,
  tintGlass,
  tintPassKey,
  tintVars,
} from "./glass-tints";
import { readPrefs } from "./prefs";
import { prefsPatchSchema } from "./prefs-patch";

const css = ([r, g, b, a]: readonly number[]) => `rgb(${r} ${g} ${b} / ${a})`;

/** WCAG contrast of two solid colors. */
function contrast(a: number[], b: number[]) {
  const lum = (c: number[]) => {
    const [r, g, bl] = c.map((v) => {
      const s = v / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const parse = (color: string) => color.match(/[\d.]+/g)!.map(Number);
const over = (glass: number[], behind: number[]) =>
  glass.slice(0, 3).map((v, i) => v * glass[3] + behind[i] * (1 - glass[3]));

describe("glass tints", () => {
  it("offers six, one free, each with a name and a pair of colors", () => {
    expect(TINTS.map((t) => t.id)).toEqual([...TINT_IDS]);
    expect(TINTS).toHaveLength(6);
    expect(TINTS[0].id).toBe(DEFAULT_TINT);
    for (const t of TINTS.slice(1)) {
      expect(t.day).toHaveLength(3);
      expect(t.night).toHaveLength(3);
    }
    expect(TINT_PRICE).toBeGreaterThan(0);
  });

  it("gives every student the free one and a bought one only to its owner", () => {
    expect(ownsTint("frost", null)).toBe(true);
    expect(ownsTint("rose", {})).toBe(false);
    expect(ownsTint("rose", { [tintPassKey("rose")]: 1 })).toBe(true);
    expect(ownsTint("rose", { [tintPassKey("blue")]: 1, "Second chance": 4 })).toBe(false);
  });

  it("puts on the pick only when it is owned", () => {
    const passes = { [tintPassKey("teal")]: 1 };
    expect(activeTint("teal", passes)).toBe("teal");
    expect(activeTint("rose", passes)).toBe("frost");
    expect(activeTint("frost", passes)).toBe("frost");
    expect(activeTint(undefined, passes)).toBe("frost");
    expect(activeTint("orange", passes)).toBe("frost");
  });

  it("leaves the quiz's own glass alone for the free one", () => {
    expect(tintVars("frost")).toEqual({});
    expect(tintGlass("frost", "day", "panel")).toBe(css(GLASS_BASE.day.panel));
    expect(tintGlass("frost", "night", "bar")).toBe(css(GLASS_BASE.night.bar));
  });

  it("sets every piece for a tint, as see-through as the plain glass", () => {
    const vars = tintVars("blue");
    expect(Object.keys(vars).sort()).toEqual([...TINT_VARS].sort());
    for (const mode of ["day", "night"] as const)
      for (const part of ["panel", "bar", "sheet", "thin", "thinbar"] as const)
        expect(parse(vars[`--kp-glass-${part}-${mode}`])[3]).toBe(GLASS_BASE[mode][part][3]);
    expect(vars["--kp-glass-panel-day"]).not.toBe(css(GLASS_BASE.day.panel));
  });

  it("keeps the same plain glass as the quiz's stylesheet", () => {
    const sheet = readFileSync(
      join(process.cwd(), "src/components/learn/quiz-shell/quiz-shell.module.css"),
      "utf8"
    );
    for (const mode of ["day", "night"] as const) {
      for (const part of ["panel", "bar", "sheet"] as const)
        expect(sheet).toContain(
          `--quiz-${part}: var(--kp-glass-${part}-${mode}, ${css(GLASS_BASE[mode][part])});`
        );
      // the thinner glass of a quiz with its own picture behind it: its page, its menu, its bar
      const thin = `var(--kp-glass-thin-${mode}, ${css(GLASS_BASE[mode].thin)});`;
      expect(sheet).toContain(`--quiz-panel: ${thin}`);
      expect(sheet).toContain(`--quiz-sheet: ${thin}`);
      expect(sheet).toContain(
        `--quiz-bar: var(--kp-glass-thinbar-${mode}, ${css(GLASS_BASE[mode].thinbar)});`
      );
    }
  });

  it("colors the quiz's glass and nothing else", () => {
    // founder, 2026-12-08: a tint is "only on the quiz engine itself". The root carries the tint's
    // colors, so the one stylesheet that may read them is the quiz's.
    const src = join(process.cwd(), "src");
    const readers = (readdirSync(src, { recursive: true }) as string[])
      .filter((f) => /\.(css|tsx?)$/.test(f) && !/\.test\.tsx?$/.test(f))
      .filter((f) => readFileSync(join(src, f), "utf8").includes("var(--kp-glass-"))
      .map((f) => relative(src, join(src, f)));
    expect(readers).toEqual(["components/learn/quiz-shell/quiz-shell.module.css"]);
  });

  it("keeps the quiz's text readable on every tint, whatever is behind the glass", () => {
    // the worst the landscape can be behind the glass: pure white and pure black
    const text = { day: [0x1d, 0x1a, 0x22], night: [0xf6, 0xf1, 0xe7] };
    const worst = { day: [0, 0, 0], night: [255, 255, 255] };
    for (const t of TINTS) {
      // by day the frost also brightens what is behind; the page itself must carry 4.5:1 on white
      const day = over(parse(tintGlass(t.id, "day", "panel")), [255, 255, 255]);
      expect(contrast(text.day, day)).toBeGreaterThan(7);
      const night = over(parse(tintGlass(t.id, "night", "panel")), [0, 0, 0]);
      expect(contrast(text.night, night)).toBeGreaterThan(7);
      // and neither tint may be darker by day, or lighter by night, than the plain glass allows
      expect(over(parse(tintGlass(t.id, "day", "panel")), worst.day)[1]).toBeGreaterThan(120);
      expect(over(parse(tintGlass(t.id, "night", "panel")), worst.night)[1]).toBeLessThan(125);
    }
  });

  it("is one of the student's saved choices", () => {
    expect(prefsPatchSchema.safeParse({ glass: "rose" }).success).toBe(true);
    expect(prefsPatchSchema.safeParse({ glass: "orange" }).success).toBe(false);
    expect(readPrefs({ glass: "purple" }).glass).toBe("purple");
    expect(readPrefs({ glass: "nope" }).glass).toBeUndefined();
  });
});
