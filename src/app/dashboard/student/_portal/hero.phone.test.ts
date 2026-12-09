import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The Library chooser on a phone (founder, 2026-12-08): each sign shows its name, its count and its
// gold line, sits in the middle band of its half, and the stage is laid out on the small viewport,
// which no browser bar covers. jsdom cannot apply media queries, so this reads the phone rules; the
// iPhone simulator is the real proof.
const css = readFileSync(join(__dirname, "hero.module.css"), "utf8");
const phone = css.slice(css.indexOf("@media (max-width: 699px) and (orientation: portrait)"));
const block = phone.slice(0, phone.indexOf("\n}\n") + 2);

describe("the Library chooser on a phone", () => {
  it("shows the count and the gold line, never hidden to sight", () => {
    expect(block).not.toMatch(/clip-path:\s*inset\(50%\)/);
    expect(block).not.toMatch(/:is\(\.meta, \.band\)/);
  });

  it("lays the stage out on the small viewport", () => {
    expect(block).toMatch(/height:\s*100svh/);
  });

  it("keeps each sign clear of the seam and the portal's bar, away from the screen's edges", () => {
    expect(block).toMatch(
      /\[data-side="0"\][^}]*align-content:\s*end;[^}]*padding-bottom:\s*calc\(13\.45vw \+ 24px\)/
    );
    expect(block).toMatch(
      /\[data-side="1"\][^}]*align-content:\s*center;[^}]*padding-top:\s*calc\(13\.45vw \+ 24px\)/
    );
  });

  it("shows the round arrow on a phone only", () => {
    expect(css.slice(0, css.indexOf("@media (max-width: 699px)"))).toMatch(
      /\.go\s*\{\s*display:\s*none;/
    );
    expect(block).toMatch(/\.go\s*\{\s*display:\s*grid;/);
  });
});
