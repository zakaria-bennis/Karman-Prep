// The landscape reaches the bottom of an iPhone's screen through edge.css, which finds the landscape and the home
// page's opening by their attributes. A renamed attribute, or the rule reaching a browser that would shake the
// landscape as it is scrolled, shows on no computer: only on a phone.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(join(process.cwd(), "src", file), "utf8");
const css = read("app/(site)/styles/edge.css").replace(/\/\*[\s\S]*?\*\//g, "");

describe("the landscape on an iPhone", () => {
  it("is found by the attributes the components carry", () => {
    expect(css).toContain(":is([data-backdrop], [data-intro])");
    expect(read("components/site/SiteValley.tsx")).toContain('data-backdrop=""');
    expect(read("components/site/home/intro/HomeIntro.tsx")).toContain('data-intro=""');
  });

  it("travels with the page only where Safari moves it apart from the scripts", () => {
    const gate = css.slice(css.indexOf("@supports"), css.indexOf("{"));
    for (const need of [
      "-webkit-touch-callout: none",
      "display: grid-lanes",
      "animation-timeline: scroll()",
    ])
      expect(gate).toContain(need);
    expect(css.indexOf("@supports")).toBeLessThan(css.indexOf("position: absolute"));
  });

  it("moves one pixel for each pixel scrolled", () => {
    expect(css).toContain("animation-range: 0px 100000px");
    expect(css).toContain("translateY(100000px)");
  });

  it("colors both the page and the sky behind it at the page's end, or a light line shows there", () => {
    expect(css).toContain(":is(html, body):has(#ks.lit > .ft)");
    expect(css).not.toMatch(/(^|\n)\s*body:has\(#ks/);
  });

  it("ends in the lake's color once the lake is drawn", () => {
    expect(css).toContain('#ks.lit[data-lake="up"] > .ft');
    expect(css).toContain('#ks.lit[data-lake="up"][data-mode="dark"] > .ft');
    expect(read("components/site/SiteValley.tsx")).toContain(
      'ks.dataset.lake = drawn ? "up" : "no"'
    );
  });

  it("is loaded with the site's styles", () => {
    expect(read("app/(site)/site-styles.ts")).toContain('"./styles/edge.css"');
  });
});

// Set lower than the screen's top edge, the bar let buttons and pictures show above it, behind an iPhone's clock.
it("starts the top bar at the screen's very top edge, with a plain color of its own", () => {
  const painted = readFileSync("src/app/(site)/styles/painted.css", "utf8");
  const bar = painted.match(/\n\.ks\.lit \.hd \{([^}]*)\}/)![1];
  expect(bar).toMatch(/inset: 0 0 auto;/);
  expect(bar).toMatch(/background: var\(--wash, var\(--mist\)\);/);
});
