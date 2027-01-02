// What a screen needs of its style sheets and a test cannot draw: what is in them, rule by rule.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import katex from "katex";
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
  const css = sheet("tray");
  expect(rule(css, ".tray.tray")).toContain("flex-wrap: wrap");
  expect(rule(css, ".tray.tray")).not.toContain("overflow-x");
  expect(rule(css, ".tray.tray button")).toContain("white-space: normal");
  // on a phone they are one line as wide as the page, which slides
  expect(rule(css, ".tray.tray.tray")).toMatch(/flex-wrap: nowrap;.*overflow-x: auto/);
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

it("the keyboard's ring is whole: inside what would cut it, and on the report's buttons too", () => {
  const ring = (name: string, selector: string) =>
    rule(sheet(name), `${selector}:focus-visible`).match(/outline-offset: (-?\d+)px/)?.[1];
  // each selector outranks the lit look's own ring (four classes, portal-lit.css)
  expect(Number(ring("practice", ".lists.lists.lists h2 button"))).toBeLessThan(0);
  expect(Number(ring("people", ".list.list.list.list"))).toBeLessThan(0);
  expect(Number(ring("school", ".head.head [data-page-bar] h1"))).toBeLessThan(0);
  expect(rule(sheet("report"), ".btn:focus-visible")).toContain("outline: 3px solid var(--ink)");
  // an opened question's words stand clear of the ring of the row above them
  expect(rule(sheet("review"), ".body")).toContain("padding: 10px");
});

it("the chosen one of a tray is ringed in ink, and a switch that is off has an edge's strength", () => {
  const lens = '[aria-pressed="true"] > span:first-child';
  expect(rule(sheet("tray"), `.tray.tray button${lens}`)).toContain("0 0 0 2px var(--ink)");
  expect(rule(sheet("practiceBoard"), `.list ${lens}`)).toContain("0 0 0 2px currentColor");
  expect(rule(sheet("assign"), ".own i")).toContain("background: var(--field-edge)");
});

it("an equation on a phone breaks between its parts, never inside one", () => {
  // the part's name is KaTeX's own, and has changed with its version: it is looked up in what it draws
  const part = /class="katex-html"[^>]*><span class="([\w-]+)"/.exec(
    katex.renderToString("x+1")
  )![1];
  const css = sheet("practice").replace(/\s+/g, " ");
  expect(css).toContain(
    `.line :global(.${part}), .line :global(.${part}) * { white-space: nowrap; }`
  );
});

it("on a phone the report's names stay as its table slides, and a phone held sideways hides nothing", () => {
  expect(rule(sheet("report"), ".table :is(thead, tbody) th:first-child")).toContain(
    "position: sticky; left: 0; background: #fffdf8"
  );
  expect(rule(sheet("school"), ".frame > nav")).toContain("position: static");
  expect(rule(sheet("practice"), ".lists h2")).toContain("position: static");
});

it("a button that waits looks as if it does, and the note under a name has a line of its own", () => {
  expect(rule(sheet("sheet"), '.sheet button[aria-disabled="true"]')).toContain("opacity: 0.5");
  expect(rule(sheet("school"), ".inline .full")).toContain("flex: 1 0 100%");
});

it("a long name or email stays in its window, and a list of teachers in its panel", () => {
  expect(rule(sheet("sheet"), ".sheet[data-small] > :is(.body, .foot)")).toContain(
    "overflow-wrap: anywhere"
  );
  expect(rule(sheet("people"), ".hand select")).toContain("min-width: 0");
  expect(rule(sheet("people"), ".waits")).toContain("order: -1");
  expect(rule(sheet("school"), ".head > h1")).toContain("line-height: 20px");
  expect(rule(sheet("account"), ".account .said")).toContain("scroll-margin-bottom");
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

it("the report's headings stay in view on a wide screen, and are words on paper", () => {
  const css = sheet("report");
  expect(rule(css, ".table thead th[data-number]")).toContain("position: sticky");
  // the words are hidden on a wide screen alone; the button is there and nowhere else
  expect(css.indexOf("min-width: 720px")).toBeLessThan(css.indexOf(".printed"));
  expect(rule(css, ".sort")).toContain("display: none");
});

it("the class board's question grows with the screen, on top of the teacher's own text size", () => {
  const css = sheet("practiceBoard");
  expect(rule(css, ".board [data-quiz-shell]")).toMatch(
    /var\(--quiz-text-scale, 1\) \* var\(--room\)/
  );
  const room = [...rule(css, ".board [data-quiz-shell]").matchAll(/--room: ([\d.]+)/g)].map(
    (m) => +m[1]
  );
  expect(room).toEqual([...room].sort((a, b) => a - b));
  expect(room.at(-1)).toBeGreaterThanOrEqual(3);
});

it("two panes come with the room for them, never with a mouse", () => {
  for (const name of ["today", "homework", "people", "overview"])
    expect(sheet(name)).not.toMatch(
      /min-width: \d+px\) and \(hover: hover\) \{\s*\.[\w-]+ \{\s*grid-template-columns/
    );
});
