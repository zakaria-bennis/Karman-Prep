// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fitRow, keepRow, sizeToFit } from "./press-fit";

describe("a typed line too long for its row", () => {
  it("is written smaller by as much as it is too wide, and never tiny", () => {
    expect(sizeToFit(20, 300, 280)).toBeNull();
    expect(sizeToFit(20, 270, 300)).toBe(18);
    expect(sizeToFit(20, 100, 400)).toBe(12);
    expect(sizeToFit(20, 0, 400)).toBeNull();
  });

  it("changes only its own row", () => {
    const frame = document.createElement("div");
    frame.innerHTML = ["a", "b"]
      .map(
        (id) =>
          `<div data-row-id="${id}"><i class="mq-root-block" style="font-size:20px"></i></div>`
      )
      .join("");
    for (const el of frame.querySelectorAll(".mq-root-block")) {
      Object.defineProperty(el, "clientWidth", { value: 270 });
      Object.defineProperty(el, "scrollWidth", { value: 300 });
    }
    document.body.append(frame);
    fitRow(frame, "a");
    const size = (id: string) =>
      frame
        .querySelector<HTMLElement>(`[data-row-id="${id}"]`)
        ?.style.getPropertyValue("--kc-size-math");
    expect([size("a"), size("b")]).toEqual(["18px", ""]);
  });
});

describe("the line in use stays in sight", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const listWith = (start: number) => {
    const frame = document.createElement("div");
    frame.innerHTML = '<div style="overflow-y:auto"><div data-row-id="a"></div></div>';
    document.body.append(frame);
    const list = frame.firstElementChild as HTMLElement;
    const row = list.firstElementChild as HTMLElement;
    const at = { height: 50, up: 0, glides: true };
    const box = (top: number, h: number) => ({ top, bottom: top + h, height: h }) as DOMRect;
    list.getBoundingClientRect = () => box(0, 80);
    row.getBoundingClientRect = () => box(start - at.up, at.height);
    Object.defineProperty(row, "offsetHeight", { get: () => at.height });
    Object.defineProperty(list, "clientHeight", { value: 80 });
    Object.defineProperty(list, "scrollHeight", { value: 400 });
    Object.defineProperty(list, "scrollTop", { get: () => at.up });
    const moves: number[] = [];
    list.scrollBy = ((o: ScrollToOptions) => {
      moves.push(o.top ?? 0);
      if (at.glides) at.up += o.top ?? 0;
    }) as typeof list.scrollBy;
    return { frame, list, at, moves };
  };

  it("is shown again when it has grown, and a list the student scrolls is left alone", () => {
    const { frame, list, at, moves } = listWith(20);
    const stop = keepRow(frame, "a", true);
    expect(moves).toEqual([]); // whole already
    at.height = 75; // its answer has come
    vi.advanceTimersByTime(600);
    expect(moves).toEqual([18]);
    list.dispatchEvent(new Event("wheel", { bubbles: true }));
    at.up = 0; // the student scrolls back up
    vi.advanceTimersByTime(600);
    expect(moves).toEqual([18]);
    stop();
    at.height = 90;
    vi.advanceTimersByTime(2000);
    expect(moves).toEqual([18]);
  });

  it("is brought into sight again when the calculator's own jump has ended the glide", () => {
    const { frame, at, moves } = listWith(150);
    at.glides = false; // cancelled before it has moved
    const stop = keepRow(frame, "a", false);
    expect(moves).toEqual([124]);
    at.glides = true;
    vi.advanceTimersByTime(300);
    expect(moves).toEqual([124, 124]);
    vi.advanceTimersByTime(6000);
    expect(moves).toEqual([124, 124]); // in sight: left there
    stop();
  });

  it("waits while a glide is still under way", () => {
    const { frame, at, moves } = listWith(150);
    at.glides = false;
    const stop = keepRow(frame, "a", false);
    at.up = 40; // on its way
    vi.advanceTimersByTime(260);
    expect(moves).toEqual([124]);
    at.up = 124;
    vi.advanceTimersByTime(1000);
    expect(moves).toEqual([124]);
    stop();
  });
});
