// @vitest-environment jsdom
// When a live picture holds its last frame (src/lib/flight/hold.ts): pinched bigger, or covered by a
// full-screen picture. Page Zoom (Safari's aA menu) is not a pinch.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cover, covered, onUncover, onZoom, zoomed } from "@/lib/flight/hold";

function viewport(width: number, scale: number) {
  const target = new EventTarget();
  Object.assign(target, { width, scale });
  Object.defineProperty(window, "visualViewport", { value: target, configurable: true });
  Object.defineProperty(document.documentElement, "clientWidth", {
    value: 383,
    configurable: true,
  });
  return target;
}

afterEach(() => {
  Object.defineProperty(window, "visualViewport", { value: undefined, configurable: true });
});

describe("zoomed", () => {
  it("is false with no visual viewport", () => {
    expect(zoomed()).toBe(false);
  });

  it("is false at Page Zoom, where the page is laid out to what shows", () => {
    viewport(383, 1.15);
    expect(zoomed()).toBe(false);
  });

  it("is true when pinched, where less of the page shows than its width", () => {
    viewport(135, 3.26);
    expect(zoomed()).toBe(true);
  });
});

describe("onZoom", () => {
  it("calls back on each zoom change and stops when asked", () => {
    const view = viewport(383, 1);
    const fn = vi.fn();
    const stop = onZoom(fn);
    view.dispatchEvent(new Event("resize"));
    expect(fn).toHaveBeenCalledTimes(1);
    stop();
    view.dispatchEvent(new Event("resize"));
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe("cover", () => {
  it("is covered until the last cover goes, then calls back once", () => {
    const fn = vi.fn();
    const stop = onUncover(fn);
    const a = cover();
    const b = cover();
    expect(covered()).toBe(true);
    a();
    a(); // a second release changes nothing
    expect(covered()).toBe(true);
    expect(fn).not.toHaveBeenCalled();
    b();
    expect(covered()).toBe(false);
    expect(fn).toHaveBeenCalledTimes(1);
    stop();
  });
});
