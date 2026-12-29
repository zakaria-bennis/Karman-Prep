// @vitest-environment jsdom
// The motion hooks (data-part groups with their resting place on an inner group, the bowl apart from the
// fox's head, the ears and the eyes named) must not change the still drawing: the same shapes, in the
// same order, at the same places. Each shape is read with every attribute of the groups around it, in
// order, leaving out the hooks' names; a group with nothing but a name adds nothing.
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { logoLayers, logoMarkup, type LogoLayer } from "./logo";

const SHAPES = new Set(["path", "circle", "ellipse", "rect"]);

function attrs(el: Element): string {
  return [...el.attributes]
    .filter((a) => a.name !== "data-part")
    .map((a) => `${a.name}=${a.value}`)
    .join(" ");
}

/** Every shape of the drawing, in drawing order, with the attributes of the groups it sits in. */
function stillDrawing(markup: string): string[] {
  const doc = new DOMParser().parseFromString(
    `<svg xmlns="http://www.w3.org/2000/svg">${markup}</svg>`,
    "image/svg+xml"
  );
  const out: string[] = [];
  const walk = (el: Element, chain: string[]) => {
    for (const child of el.children) {
      const own = attrs(child);
      if (SHAPES.has(child.tagName)) out.push([...chain, `${child.tagName} ${own}`].join(" > "));
      else walk(child, own ? [...chain, `${child.tagName} ${own}`] : chain);
    }
  };
  walk(doc.documentElement, []);
  return out;
}

const digest = (lines: string[]) => createHash("sha256").update(lines.join("\n")).digest("hex");

describe("the logo's still drawing", () => {
  it("is the founder's straight logo, unchanged by the motion hooks", () => {
    const lines = stillDrawing(logoMarkup("m"));
    expect(lines.length).toBe(39);
    // the straight drawing (founder, 2026-12-17), the same as logo-final/karman-logo-light.svg
    expect(digest(lines)).toBe("89b80c4840573f1ec342450d6d73a0d952aa03aab55f16b269694ae018236302");
  });

  it("stands every letter on one straight line: no letter is lifted, dropped or tilted", () => {
    const doc = new DOMParser().parseFromString(
      `<svg xmlns="http://www.w3.org/2000/svg">${logoMarkup("m")}</svg>`,
      "image/svg+xml"
    );
    const places = [...doc.querySelectorAll("[data-part] > g[transform]")].map((g) =>
      g.getAttribute("transform")
    );
    expect(places.length).toBe(8);
    for (const at of places) expect(at).toMatch(/^translate\([\d.]+ 0\)$/);
  });

  it("names every moving piece once, and none of them carries a transform of its own", () => {
    const doc = new DOMParser().parseFromString(
      `<svg xmlns="http://www.w3.org/2000/svg">${logoMarkup("m")}</svg>`,
      "image/svg+xml"
    );
    const parts = [...doc.querySelectorAll("[data-part]")];
    expect(parts.map((p) => p.getAttribute("data-part"))).toEqual([
      "k",
      "a1",
      "r",
      "m",
      "a2",
      "n",
      "bowl",
      "fox",
      "ear1",
      "ear2",
      "lid",
    ]);
    for (const p of parts) expect(p.hasAttribute("transform")).toBe(false);
  });
});

describe("the logo in layers", () => {
  it("is the same drawing, each shape once, cut into the moving pieces", () => {
    const flat = (layers: LogoLayer[]): LogoLayer[] =>
      layers.flatMap((layer) => [...flat(layer.inside ?? []), layer]);
    const layers = flat(logoLayers("m"));
    expect(layers.map((layer) => layer.part)).toEqual([
      ...["k", "a1", "r", "m", "a2", "n", "bowl"],
      ...["ear1", "ear2", "fox"],
    ]);
    expect(layers.flatMap((layer) => stillDrawing(layer.markup))).toEqual(
      stillDrawing(logoMarkup("m"))
    );
  });
});
