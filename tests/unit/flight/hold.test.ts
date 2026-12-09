// @vitest-environment jsdom
// When a moving picture holds still (src/lib/flight/hold.ts): pinched bigger, or covered by a
// full-screen picture. Page Zoom (Safari's aA menu) is not a pinch.
import { afterEach, describe, expect, it, vi } from "vitest";
import { behind, cover, onLayers, onZoom, show, zoomed } from "@/lib/flight/hold";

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
  it("holds the page's stage from the first cover until the last goes, calling back at each end", () => {
    const fn = vi.fn();
    const stop = onLayers(fn);
    const a = cover();
    expect(fn).toHaveBeenCalledTimes(1);
    const b = cover();
    expect(behind("page")).toBe(true);
    a();
    a(); // a second release changes nothing
    expect(behind("page")).toBe(true);
    expect(fn).toHaveBeenCalledTimes(1);
    b();
    expect(behind("page")).toBe(false);
    expect(fn).toHaveBeenCalledTimes(2);
    stop();
  });
});

describe("zoomed, reading the page's width", () => {
  it("reads the width once while nothing is pinched, and again when it looks pinched", () => {
    viewport(383, 1);
    const read = vi.fn(() => 383);
    Object.defineProperty(document.documentElement, "clientWidth", {
      get: read,
      configurable: true,
    });
    zoomed();
    const before = read.mock.calls.length;
    for (let i = 0; i < 10; i++) expect(zoomed()).toBe(false);
    expect(read.mock.calls.length).toBe(before);
    Object.assign(window.visualViewport!, { width: 135 });
    expect(zoomed()).toBe(true);
    expect(read.mock.calls.length).toBe(before + 1);
  });

  it("reads it again when the window is resized", () => {
    viewport(383, 1);
    let page = 383;
    Object.defineProperty(document.documentElement, "clientWidth", {
      get: () => page,
      configurable: true,
    });
    zoomed();
    page = 700; // turned sideways: the page and what shows of it both widen
    Object.assign(window.visualViewport!, { width: 700 });
    window.dispatchEvent(new Event("resize"));
    expect(zoomed()).toBe(false);
  });
});

describe("layers", () => {
  it("holds a quiz world while a small picture is up, and the page while the world is up", () => {
    const fn = vi.fn();
    const stop = onLayers(fn);
    const world = {};
    const picture = {};
    const worldGone = show(world, "front");
    expect(fn).toHaveBeenCalledTimes(1);
    expect(behind("page")).toBe(true);
    expect(behind("front")).toBe(false);
    const pictureGone = show(picture, "small");
    expect(fn).toHaveBeenCalledTimes(2);
    expect(behind("front")).toBe(true);
    expect(behind("page")).toBe(true);
    expect(behind("small")).toBe(false);
    pictureGone();
    expect(fn).toHaveBeenCalledTimes(3);
    expect(behind("front")).toBe(false);
    expect(behind("page")).toBe(true);
    worldGone();
    worldGone(); // a second release changes nothing
    expect(fn).toHaveBeenCalledTimes(4);
    expect(behind("page")).toBe(false);
    stop();
  });

  it("holds the page, not a quiz world, under a full-screen cover", () => {
    const worldGone = show({}, "front");
    const gone = cover();
    worldGone();
    expect(behind("page")).toBe(true);
    expect(behind("front")).toBe(false);
    gone();
    expect(behind("page")).toBe(false);
  });
});
