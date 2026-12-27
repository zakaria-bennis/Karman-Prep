import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The Library's first screen on a phone (founder, 2026-12-08 and 2026-12-23): each sign shows its name, its count
// and its gold line, stays on its own side of the seam and clear of the portal's bar, and the stage is laid out on
// the small viewport, which no browser bar covers. jsdom cannot apply media queries, so this reads the phone rules;
// the iPhone simulator is the real proof.
const css = readFileSync(join(__dirname, "hero.module.css"), "utf8");
const phone = css.slice(css.indexOf("@media (max-width: 699px) and (orientation: portrait)"));
const block = phone.slice(0, phone.indexOf("\n}\n") + 2);

describe("the Library chooser on a phone", () => {
  it("shows the count and the gold line, never hidden to sight", () => {
    expect(block).not.toMatch(/clip-path:\s*inset\(50%\)/);
    expect(block).not.toMatch(/:is\(\.meta, \.band\)/);
  });

  it("lays the stage out on the small viewport", () => {
    expect(block).toMatch(/height:\s*calc\(100svh \/ var\(--text-k, 1\)\)/);
  });

  it("keeps each sign clear of the seam and the portal's bar", () => {
    expect(block).toMatch(/\[data-side="0"\]\s*\{\s*padding-bottom:\s*calc\(13\.45vw \+ 12px\)/);
    expect(block).toMatch(/\[data-side="1"\][^}]*padding-bottom:[^;]*76px \+ 14px\)/);
  });

  it("turns the heading pale when there is no WebGL and the stage is the plain night", () => {
    expect(block).toMatch(/\.hero\[data-plain\] \.heading\s*\{\s*color:\s*#f6f1e7;/);
  });

  it("tightens on a short screen, and stacks and scrolls on one too short for two halves", () => {
    const short = css.slice(css.indexOf("and (max-height: 700px)"));
    expect(short).toMatch(/\[data-side="1"\][^}]*padding-bottom:[^;]*76px \+ 8px\)/);
    const tiny = css.slice(css.indexOf("and (max-height: 530px)"));
    expect(tiny).toMatch(/\.picks\s*\{[^}]*overflow-y:\s*auto;/);
    expect(tiny).toMatch(
      /padding:\s*52px 0 calc\(max\(12px, env\(safe-area-inset-bottom\)\) \+ 76px/
    );
  });
});
