// @vitest-environment jsdom
// The motion hooks (data-part groups with their resting place on an inner group, the bowl apart from the
// fox's head, the ears and the eyes named) must not change the still drawing: the same shapes, in the
// same order, at the same places. Each shape is read with every attribute of the groups around it, in
// order, leaving out the hooks' names; a group with nothing but a name adds nothing.
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { logoMarkup } from "./logo";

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
  it("is the founder's pick, unchanged by the motion hooks", () => {
    const lines = stillDrawing(logoMarkup("m"));
    expect(lines.length).toBe(39);
    // the drawing as committed before the hooks (claude/new-logo 374fba17d), read the same way
    expect(digest(lines)).toBe("9ab5623549b4c09fb63787b26537851c6b7eb0f1d867e6baf2a421dda976579d");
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
