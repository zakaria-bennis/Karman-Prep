// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WAY_BOOT, startWay } from "./way";

const NOTE = "karman-way";
const page = (path: string) => {
  history.replaceState(null, "", path);
  document.body.innerHTML = '<div id="ks"><a href="/research">The research</a></div>';
  return document.getElementById("ks")!;
};
const boot = (path: string, note?: object) => {
  const ks = page(path);
  if (note) sessionStorage.setItem(NOTE, JSON.stringify(note));
  new Function(WAY_BOOT)();
  return ks.dataset.way;
};

describe("the way into the museum and back", () => {
  let still = false;
  beforeEach(() => {
    vi.useFakeTimers();
    still = false;
    sessionStorage.clear();
    localStorage.clear();
    vi.stubGlobal("matchMedia", () => ({ matches: still }));
    vi.stubGlobal("scrollTo", vi.fn());
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("opens in the clouds only for the page the note is for, once, and not from an old visit", () => {
    const at = Date.now();
    expect(boot("/research", { to: "down", at })).toBe("in");
    expect(boot("/research")).toBeUndefined();
    expect(boot("/pricing", { to: "down", at })).toBeUndefined();
    expect(boot("/about", { to: "up", at, path: "/about" })).toBe("back");
    expect(boot("/", { to: "up", at, path: "/about" })).toBeUndefined();
    expect(boot("/research", { to: "down", at: at - 20000 })).toBeUndefined();
  });

  it("never leaves a page in the clouds", () => {
    expect(boot("/research", { to: "down", at: Date.now() })).toBe("in");
    vi.advanceTimersByTime(9001);
    expect(document.getElementById("ks")!.dataset.way).toBeUndefined();
  });

  const press = (ks: HTMLElement, more: MouseEventInit = {}) => {
    const e = new MouseEvent("click", { bubbles: true, cancelable: true, ...more });
    ks.querySelector("a")!.dispatchEvent(e);
    return e.defaultPrevented;
  };

  it("drops the visitor on a plain press, and leaves a new tab and less motion alone", () => {
    const ac = new AbortController();
    let ks = page("/about");
    startWay(ks, ac.signal);
    expect(press(ks, { metaKey: true })).toBe(false);
    still = true;
    expect(press(ks)).toBe(false);
    expect(ks.dataset.way).toBeUndefined();
    still = false;
    expect(press(ks)).toBe(true);
    expect(ks.dataset.way).toBe("fall");
    ac.abort();

    ks = page("/research");
    startWay(ks, new AbortController().signal);
    expect(press(ks)).toBe(false);
  });
});
