// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { CLOSE_STEPS, fitTable, PHONE_CLOSE_STEPS, PHONE_STEPS, unfitWide } from "./table-fit";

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

describe("fitTable beside an explanation", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.replaceChildren();
  });
  /** A figure's box with `tables` tables in it, 300px wide, or 318 once it takes in the pane's side room. */
  function boxOf(needs: (pad: number, text: number) => number, tables = 1) {
    const box = document.body.appendChild(document.createElement("div"));
    box.dataset.inkFigure = "";
    box.innerHTML = "<div><table></table></div>".repeat(tables);
    const frame = box.querySelector("div")!;
    const table = box.querySelector("table")!;
    const now = (name: string) => parseFloat(table.style.getPropertyValue(name));
    Object.defineProperties(frame, {
      clientWidth: { get: () => (box.dataset.tableWide === undefined ? 300 : 318) },
      scrollWidth: { get: () => needs(now("--table-pad"), now("--table-text")) },
    });
    return {
      frame,
      fit: (explained: boolean) => fitTable(frame, table, explained),
      drawn: () => ({ pad: now("--table-pad"), text: now("--table-text") }),
      wide: () => box.dataset.tableWide !== undefined,
    };
  }
  const screen = (roomy: boolean) => vi.stubGlobal("matchMedia", () => ({ matches: roomy }));

  it("shows every column where only narrower cells and the room beside it let it", () => {
    screen(false);
    const t = boxOf((pad, text) => 340 * text + 8 * pad);
    t.fit(false);
    expect([t.drawn(), t.wide()]).toEqual([{ pad: 16, text: 1 }, false]);
    t.fit(true);
    expect([t.drawn(), t.wide()]).toEqual([{ pad: 4, text: 0.8125 }, true]);
    t.fit(false);
    expect([t.drawn(), t.wide()]).toEqual([{ pad: 16, text: 1 }, false]);
  });
  it("leaves a table that fits as it is", () => {
    screen(false);
    const t = boxOf((pad, text) => 220 * text + 8 * pad);
    t.fit(false);
    const before = t.drawn();
    t.fit(true);
    expect([t.drawn(), t.wide()]).toEqual([before, false]);
  });
  it("gives the side room back once narrower letters let the table fit without it", () => {
    screen(false);
    let letters = 340;
    const t = boxOf((pad, text) => Math.max(letters * text + 8 * pad, t.wide() ? 318 : 300));
    t.fit(true);
    expect(t.wide()).toBe(true);
    letters = 200;
    // no width has changed, so nothing tells of it but the font itself
    t.fit(true);
    expect(t.wide()).toBe(true);
    expect(unfitWide(t.frame)).toBe(true);
    t.fit(true);
    expect(t.wide()).toBe(false);
    expect(unfitWide(t.frame)).toBe(false);
  });
  it("holds the title anew each time the room changes", () => {
    screen(false);
    const seen: boolean[] = [];
    const t = boxOf((pad, text) => 340 * text + 8 * pad);
    fitTable(t.frame, t.frame.querySelector("table")!, true, () => seen.push(t.wide()));
    expect(seen).toEqual([true]);
    unfitWide(t.frame);
    fitTable(t.frame, t.frame.querySelector("table")!, true, () => seen.push(t.wide()));
    expect(seen).toEqual([true, false, true]);
  });
  it("keeps 14px in a table that swipes all the same, with narrow cells", () => {
    screen(false);
    const phone = boxOf(() => 700);
    phone.fit(true);
    expect(phone.drawn()).toEqual({ pad: 5, text: 0.875 });
    screen(true);
    const laptop = boxOf(() => 700);
    laptop.fit(true);
    expect(laptop.drawn()).toEqual({ pad: 6, text: 0.78 });
  });
  it("gives a pair of tables no side room, which each would take back from the other", () => {
    screen(false);
    const pair = boxOf(() => 700, 2);
    pair.fit(true);
    expect(pair.wide()).toBe(false);
  });
  it("never sets text under 13px", () => {
    expect(Math.min(...PHONE_CLOSE_STEPS.map((s) => 16 * s.text))).toBe(13);
    expect(Math.round(Math.min(...CLOSE_STEPS.map((s) => 18 * s.text)))).toBe(13);
  });
});
