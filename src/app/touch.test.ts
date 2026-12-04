// The phone tap rules (touch.css) must leave the calculator exactly as it is on main, and must
// weigh nothing so a control's own pressed style always wins (review of PR 393, 2026-12-04).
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
