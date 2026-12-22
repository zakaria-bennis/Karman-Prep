// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { fitTable, TABLE_STEPS } from "@/components/learn/figures/table-fit";

/** A frame 600px wide around a table `needs(text, pad)` px wide. */
function frameOf(needs: (text: number, pad: number) => number) {
  const frame = document.createElement("div");
  const table = document.createElement("table");
  frame.append(table);
  const read = (name: string) => parseFloat(table.style.getPropertyValue(name));
  Object.defineProperty(frame, "clientWidth", { get: () => 600 });
  Object.defineProperty(frame, "scrollWidth", {
    get: () => Math.max(600, needs(read("--table-text"), read("--table-pad"))),
  });
  return { frame, table, drawn: () => [read("--table-text"), read("--table-pad")] };
}
const screen = (roomy: boolean) =>
  vi.stubGlobal("matchMedia", () => ({ matches: roomy }) as MediaQueryList);

describe("fitTable", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("leaves a table that fits at full size", () => {
    screen(true);
    const t = frameOf(() => 500);
    fitTable(t.frame, t.table);
    expect(t.drawn()).toEqual([1, 16]);
  });
  it("on a laptop, stops at the largest step that fits", () => {
    screen(true);
    const t = frameOf((text, pad) => 480 * text + 16 * pad);
    fitTable(t.frame, t.table);
    expect(t.drawn()).toEqual([0.94, 9]);
  });
  it("keeps full size on a phone, and where no step fits", () => {
    screen(false);
    const phone = frameOf((text) => 700 * text);
    fitTable(phone.frame, phone.table);
    expect(phone.drawn()).toEqual([1, 16]);
    screen(true);
    const huge = frameOf(() => 2000);
    fitTable(huge.frame, huge.table);
    expect(huge.drawn()).toEqual([1, 16]);
  });
  it("never draws a laptop's text under 12px", () => {
    expect(Math.min(...TABLE_STEPS.map((s) => s.text)) * 18).toBeGreaterThanOrEqual(12);
  });
});
