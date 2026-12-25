// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { fitTable, PHONE_STEPS } from "./table-fit";

/** A frame 300px wide, and a table that needs `needs(pad, text)` px. */
function draw(roomy: boolean, needs: (pad: number, text: number) => number) {
  vi.stubGlobal("matchMedia", () => ({ matches: roomy }));
  const table = document.createElement("table");
  const now = (name: string) => parseFloat(table.style.getPropertyValue(name));
  const frame = {
    clientWidth: 300,
    get scrollWidth() {
      return needs(now("--table-pad"), now("--table-text"));
    },
  } as HTMLElement;
  fitTable(frame, table);
  return { pad: now("--table-pad"), text: now("--table-text") };
}

describe("fitTable", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("on a phone gives up side padding before text", () => {
    expect(draw(false, (pad) => 220 + 8 * pad)).toEqual({ pad: 10, text: 1 });
    expect(draw(false, (pad, text) => 270 * text + 8 * pad)).toEqual({ pad: 5, text: 0.875 });
  });
  it("never sets a phone's text under 14px, and leaves a wide table at full size to swipe", () => {
    expect(Math.min(...PHONE_STEPS.map((s) => 16 * s.text))).toBe(14);
    expect(draw(false, () => 500)).toEqual({ pad: 16, text: 1 });
  });
});
