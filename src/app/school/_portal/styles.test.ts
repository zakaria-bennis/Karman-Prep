// What a screen needs of its style sheets and a test cannot draw: what is in them, rule by rule.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const sheet = (name: string) =>
  readFileSync(join(import.meta.dirname, `${name}.module.css`), "utf8").replace(
    /\/\*[\s\S]*?\*\//g,
    ""
  );
/** What the rules of one selector say, in order. */
const rule = (css: string, selector: string): string =>
  css
    .split("}")
    .map((x) => x.split("{"))
    .filter((x) => x.length > 1 && x.at(-2)!.trim() === selector)
    .map((x) => x.at(-1)!.replace(/\s+/g, " "))
    .join("");

it("Close stays round beside a long name", () => {
  const css = sheet("sheet");
  expect(rule(css, ".close")).toContain("flex: none");
  expect(rule(css, ".top h2")).toContain("overflow-wrap: anywhere");
});

it("the button under a sheet has no ground of its own, in either look", () => {
  expect(rule(sheet("sheet"), ".foot")).not.toContain("background");
  expect(rule(sheet("assign"), ".foot")).not.toMatch(/background|sticky/);
});

it("choices that do not fit in one line go on in the next", () => {
  const css = sheet("school");
  expect(rule(css, ".frame .tray")).toContain("flex-wrap: wrap");
  expect(rule(css, ".frame .tray")).not.toContain("overflow-x");
  expect(rule(css, ".frame .tray button")).toContain("white-space: normal");
});

it("a list that goes on fades at its foot", () => {
  expect(rule(sheet("assign"), ".list:not(.whole)")).toContain("mask-image: linear-gradient");
  expect(rule(sheet("practice"), ".lists ul + h2::before")).toContain("linear-gradient");
  expect(rule(sheet("report"), ".scroll")).toMatch(/linear-gradient\(.* local/);
});

it("the way back gives way to the page's own name", () => {
  const css = sheet("school");
  const bar = ".head[data-words] [data-page-bar] >";
  expect(rule(css, `${bar} :first-child`)).toContain("min-width: 0");
  expect(rule(css, `${bar} :nth-child(2)`)).toContain("min-width: min-content");
});

it("the keyboard's place is never under the bar", () => {
  expect(rule(sheet("school"), ".main :is(a, button, input, select, [tabindex])")).toContain(
    "scroll-margin-bottom"
  );
});

it("nothing sticks out of a small phone", () => {
  for (const [name, selector] of [
    ["people", ".open"],
    ["practice", ".class"],
  ])
    expect(rule(sheet(name), selector)).toContain("grid-template-columns: minmax(0, 1fr)");
  expect(rule(sheet("people"), ".open .email")).toContain("overflow-wrap: anywhere");
  expect(rule(sheet("report"), ".mapRow")).toMatch(/minmax\(0, 1fr\); gap: 4px/);
});

it("what went wrong has a line of its own beside a student's buttons", () => {
  expect(rule(sheet("classGroups"), ".does > p")).toContain("flex: 1 0 100%");
});

it("six classes stand on a phone's School page", () => {
  expect(rule(sheet("overview"), ".few > li:nth-child(n + 7)")).toContain("display: none");
});

it("the report has a margin on paper", () => {
  expect(rule(sheet("report"), "@page")).toContain("margin: 14mm");
});

/** Contrast of an edge (so much of the ink, over a ground) with that ground. */
function contrast(ink: string, share: number, ground: string): number {
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const light = (c: number[]) => {
    const [r, g, b] = c.map((v) =>
      v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4
    );
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [i, g] = [rgb(ink), rgb(ground)];
  const [a, b] = [light(i.map((v, n) => v * share + g[n] * (1 - share))), light(g)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
it("the edge of a field is 3 to 1 on the glass it stands on", () => {
  const css = sheet("school");
  const share = (selector: string) =>
    Number(/--field-edge: color-mix\(in srgb, var\(--ink\) (\d+)%/.exec(rule(css, selector))?.[1]) /
    100;
  for (const ground of ["#fcf8f3", "#d8d3d6"])
    expect(contrast("#1d1a22", share(".frame"), ground)).toBeGreaterThanOrEqual(3);
  for (const ground of ["#14152a", "#3a3553"])
    expect(contrast("#f6f1e7", share('.frame[data-mode="dark"]'), ground)).toBeGreaterThanOrEqual(
      3
    );
  expect(rule(css, ".frame .input")).toContain("var(--field-edge)");
  expect(rule(sheet("practice"), ".find")).toContain("var(--field-edge)");
});
