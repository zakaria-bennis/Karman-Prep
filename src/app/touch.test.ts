// @vitest-environment jsdom
// The phone tap rules (touch.css) must leave the calculator, and the button that opens it, exactly
// as they are on main, and must weigh nothing so a control's own pressed style always wins (reviews
// of PR 393, 2026-12-04).
// Measured in a browser on the real calculator too: 215 elements, 0 changes (mobile-round notes).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(__dirname, "touch.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
/** Every selector list in the sheet, outside @media wrappers. */
const selectors = [...css.matchAll(/([^{}]+)\{[^{}]*\}/g)]
  .map((m) => m[1].trim())
  .filter((s) => s && !s.startsWith("@"));

describe("touch.css", () => {
  it("has rules to check", () => {
    expect(selectors.length).toBeGreaterThanOrEqual(2);
  });

  it("never sets the tap highlight (Tailwind's base already makes it transparent everywhere)", () => {
    expect(css).not.toMatch(/tap-highlight/);
  });

  it("leaves out the calculator window and everything in it, in every rule", () => {
    for (const s of selectors) {
      expect(s).toContain("[data-calculator-window] *");
      expect(s).toContain("[data-calculator-window-fallback] *");
      expect(s).toMatch(/:not\(\s*\[data-calculator-window\]/);
    }
  });

  it("leaves out the button that opens the calculator, in every rule", () => {
    for (const s of selectors) {
      expect(s).toContain("[data-calculator-trigger],");
      expect(s).toContain("[data-calculator-trigger] *");
    }
  });

  it("matches real controls, but not the calculator, its button or anything inside them", () => {
    document.body.innerHTML = `
      <div class="tools">
        <button id="trigger" type="button" data-calculator-trigger><svg id="trigger-icon"></svg></button>
        <button id="hint" type="button">Hint</button>
      </div>
      <div data-calculator-window><button id="key" type="button">7</button></div>
      <div data-calculator-window-fallback><a id="fallback-link" href="#x">Open</a></div>
      <a id="link" href="/x">Library</a>
      <div id="card" role="button" tabindex="0">Card</div>`;
    const el = (id: string) => document.getElementById(id)!;
    // :active cannot be held in jsdom: test the dim rule as if the finger were down
    const rules = selectors.map((s) => s.replace(":where(:active)", ""));
    for (const rule of rules) {
      for (const id of ["hint", "link", "card"])
        expect(el(id).matches(rule), `${id} / ${rule}`).toBe(true);
      for (const id of ["trigger", "trigger-icon", "key", "fallback-link"])
        expect(el(id).matches(rule), `${id} / ${rule}`).toBe(false);
    }
  });

  it("is turned off on the two large surfaces where it looked wrong on an iPhone", () => {
    const read = (path: string) => readFileSync(join(__dirname, path), "utf8");
    // the Library's two halves (the frosted plaque went gray) and the lesson video's board
    expect(read("dashboard/student/_portal/hero.module.css")).toMatch(
      /\.hero \.pick:active\s*\{\s*filter:\s*none;/
    );
    expect(read("dashboard/student/_portal/lesson/video.module.css")).toMatch(
      /\.stage:active\s*\{\s*filter:\s*none;/
    );
  });

  it("weighs nothing: every part of every selector sits inside :where()", () => {
    for (const s of selectors) {
      // strip each :where(...) group, balancing parentheses; nothing may be left over
      let rest = s;
      for (;;) {
        const at = rest.indexOf(":where(");
        if (at < 0) break;
        let depth = 0;
        let end = at + ":where".length;
        for (; end < rest.length; end++) {
          if (rest[end] === "(") depth++;
          else if (rest[end] === ")" && --depth === 0) break;
        }
        rest = rest.slice(0, at) + rest.slice(end + 1);
      }
      expect(rest.trim()).toBe("");
    }
  });

  it("does not dim a control marked disabled", () => {
    const dim = selectors.find((s) => s.includes(":active"));
    expect(dim).toBeDefined();
    expect(dim).toContain(':not([aria-disabled="true"])');
    expect(dim).toContain("button:not(:disabled)");
  });

  it("dims with brightness, never opacity (opacity drops a glass button's blur on an iPhone)", () => {
    expect(css).toMatch(/filter:\s*brightness\(/);
    expect(css).not.toMatch(/opacity\s*:/);
  });
});
