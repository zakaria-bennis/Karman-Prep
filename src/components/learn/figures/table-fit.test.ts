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
  it("fitted anew, takes back the room a step gave to the names of the rows", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const table = document.createElement("table");
    table.innerHTML = "<tbody><tr><th>name</th><td>1</td></tr></tbody>";
    const names = table.querySelector("th")!;
    // a title still on one line made the table 480 wide, and a step gave the names 97 more
    let title = 480;
    const frame = {
      clientWidth: 300,
      get scrollWidth() {
        const pad = parseFloat(table.style.getPropertyValue("--table-pad") || "16");
        return Math.max(title, 200 + 8 * pad + (names.style.minWidth ? 97 : 0));
      },
    } as HTMLElement;
    fitTable(frame, table);
    names.style.minWidth = "221px";
    table.dataset.room = "97";
    title = 280;
    fitTable(frame, table);
    expect(names.style.minWidth).toBe("");
    expect(table.dataset.room).toBeUndefined();
    expect(frame.scrollWidth).toBeLessThanOrEqual(300);
  });
});
