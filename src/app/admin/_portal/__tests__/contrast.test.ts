// What the admin's own colors measure on the picture, worked out from the stylesheets and the pixels a tester's
// pictures gave (light look, 2027-01-01): the darkest and the palest ground each of them lies on.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

type Rgb = [number, number, number];
const css = (path: string) => readFileSync(`src/${path}`, "utf8");
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
const mix = (a: Rgb, b: Rgb, part: number) => a.map((v, i) => v * part + b[i] * (1 - part)) as Rgb;
const light = (c: Rgb) => {
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: Rgb, b: Rgb) => {
  const [lo, hi] = [light(a), light(b)].sort((x, y) => x - y);
  return (hi + 0.05) / (lo + 0.05);
};
const find = (text: string, rule: RegExp) => {
  const m = rule.exec(text);
  if (!m) throw new Error(`not found: ${rule}`);
  return m[1];
};
const WHITE: Rgb = [255, 255, 255];
const INK: Rgb = [29, 26, 34];

it("white on the review's Approve is at least 4.5 to 1", () => {
  const green = find(
    css("app/admin/bank/review/review.module.css"),
    /\.choice\[data-tone="good"\] \{\s*background: (#[0-9a-f]{6})/
  );
  expect(ratio(WHITE, hex(green))).toBeGreaterThanOrEqual(4.5);
});

it("a filled bar is at least 3 to 1 on its track in the light look, and dark keeps its pale blue", () => {
  const bars = css("app/admin/_portal/bars.module.css");
  const part = Number(find(bars, /--level-platinum\) (\d+)%, #000/)) / 100;
  const blue = hex(find(css("app/level-colors.css"), /--level-platinum: (#[0-9a-f]{6})/));
  const bar = mix(blue, [0, 0, 0], part);
  // the darkest and the palest track on the Bank, and the track in the review card
  for (const track of [
    [154, 156, 151],
    [222, 214, 206],
    [218, 219, 216],
  ] as Rgb[])
    expect(ratio(bar, track)).toBeGreaterThanOrEqual(3);
  expect(bars.match(/\[data-kp-mode="light"\]/g)).toHaveLength(1);
  expect(bars.match(/\{/g)).toHaveLength(1);
});

it("a level short of 30 is at least 4.5 to 1 on the darkest of the picture", () => {
  const faint = Number(
    find(css("app/admin/bank/bank.module.css"), /td\[data-short\] \{\s*opacity: ([\d.]+)/)
  );
  for (const ground of [
    [147, 156, 160],
    [169, 190, 221],
  ] as Rgb[])
    expect(ratio(mix(INK, ground, faint), ground)).toBeGreaterThanOrEqual(4.5);
});

it("the staff tools' colors follow the look he chose, not the computer's", () => {
  const tokens = css("components/admin/workbench/tokens.css");
  const [, dark] = tokens.split(':root[data-kp-mode="dark"] .kp-shell {');
  const warn = hex(find(dark, /--warn: (#[0-9a-f]{6})/));
  // the card of a flagged question, in the dark look
  expect(ratio(warn, [24, 22, 30])).toBeGreaterThanOrEqual(4.5);
  const day = hex(find(tokens, /^\.kp-shell \{\s*--warn: (#[0-9a-f]{6})/m));
  expect(ratio(day, hex("#fffaf3"))).toBeGreaterThanOrEqual(4.5);
});

it("the chosen tab of an old tool is filled and ringed, past the shell's rule that takes both off", () => {
  const sheet = css("components/admin/workbench/workbench.css");
  const chosen = find(sheet, /\.wb \.wb-tab\[aria-current="page"\] \{([^}]*)\}/);
  expect(chosen).toMatch(/background: color-mix\(in srgb, var\(--wb-ink\) 16%/);
  expect(chosen).toMatch(/box-shadow: inset 0 0 0 2px var\(--wb-ink\)/);
});

it("a main button of an old tool keeps its own ink on its ground, past the same rule", () => {
  const sheet = css("components/admin/workbench/workbench.css");
  const main = find(sheet, /\.wb button\.wb-btn\[data-variant="primary"\] \{([^}]*)\}/);
  expect(main).toContain("background: var(--wb-accent)");
  expect(main).toContain("color: var(--wb-accent-ink)");
  const lit = css("components/portal/portal-lit.css");
  const pairs = [...lit.matchAll(/--accent: (#[0-9a-f]{6});\s*--accent-ink: (#[0-9a-f]{6})/g)];
  expect(pairs.length).toBeGreaterThan(1);
  for (const [, ground, ink] of pairs)
    expect(ratio(hex(ink), hex(ground))).toBeGreaterThanOrEqual(4.5);
});

it("Question preview's Approve and the button that sends a flag are the portal's main button, whose words can be read", () => {
  // the shell takes the color off every other button, so a fill of its own came with words that were never meant for it
  const bar = css("app/admin/questions/preview/PreviewActionBar.tsx");
  expect(bar.match(/className=\{ui.btn\}\s*data-kind="main"/g)).toHaveLength(2);
  expect(bar).not.toMatch(/bg-\[color:var\(--(good|late|warn)\)\]/);
});

it("an email on a row of Today wraps on a phone", () => {
  const phone = css("app/admin/_portal/opens.module.css").split("@media (max-width")[1];
  const title = find(phone, /\.words b \{([^}]*)\}/);
  expect(title).toMatch(/white-space: normal;\s*overflow-wrap: anywhere/);
  expect(title).not.toMatch(/line-clamp/);
});
