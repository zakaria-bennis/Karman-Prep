// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  INTRO_BOOT,
  INTRO_CLAIM_MS,
  INTRO_FAILSAFE_MS,
  INTRO_FLY_AT,
  INTRO_FLY_MS,
  INTRO_HOLD_MS,
  INTRO_OUT_MS,
  INTRO_SEEN,
  INTRO_SKIP_MS,
} from "./boot";

const html = document.documentElement;
/** Listeners the script put on window, so each test can take them off again. */
let added: [string, EventListenerOrEventListenerObject][] = [];
/** The flights the script started: the keyframes it gave the flying logo. */
let flights: Keyframe[][] = [];
/** The flights' animations, so a test can finish one. */
let anims: { onfinish: null | (() => void) }[] = [];

function boot(
  { reduce = false, held = false }: { reduce?: boolean; held?: boolean } = {},
  frames: (f: FrameRequestCallback) => number = () => 0
) {
  window.matchMedia = ((q: string) => ({ matches: reduce, media: q })) as typeof window.matchMedia;
  // a browser that never settles, unless a test gives it frames: the letters start at the latest moment
  vi.stubGlobal("requestAnimationFrame", frames);
  new Function(INTRO_BOOT)();
  if (!held) vi.advanceTimersByTime(INTRO_HOLD_MS);
}

const has = (c: string) => html.classList.contains(c);

/** A box where getBoundingClientRect will find it. */
function box(el: Element | null, r: { left: number; top: number; width: number; height: number }) {
  if (!el) throw new Error("missing");
  el.getBoundingClientRect = () =>
    ({ ...r, right: r.left + r.width, bottom: r.top + r.height, x: r.left, y: r.top }) as DOMRect;
}

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
  localStorage.clear();
  html.className = "";
  html.removeAttribute("style");
  flights = [];
  anims = [];
  document.body.innerHTML = `<div id="ks"><header class="hd"><a class="mark"><svg class="k-logo"></svg></a></header><div id="ki-fly"></div><button id="skip">Skip</button></div>`;
  const fly = document.getElementById("ki-fly")!;
  fly.animate = ((frames: Keyframe[]) => {
    flights.push(frames);
    const a = { onfinish: null };
    anims.push(a);
    return a as unknown as Animation;
  }) as typeof fly.animate;
  box(fly, { left: 330, top: 200, width: 620, height: 188 });
  box(document.querySelector(".hd .k-logo"), { left: 64, top: 30, width: 120, height: 36 });
  const add = window.addEventListener.bind(window);
  vi.spyOn(window, "addEventListener").mockImplementation((type, fn, opts) => {
    if (fn) added.push([type, fn]);
    add(type, fn, opts);
  });
});

afterEach(() => {
  vi.runAllTimers();
  for (const [type, fn] of added) window.removeEventListener(type, fn, true);
  added = [];
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("home intro boot", () => {
  it("plays on the first visit: cover up, headline waiting, the logo placed for this screen", () => {
    boot();
    expect(has("intro-on")).toBe(true);
    expect(has("claim-wait")).toBe(true);
    expect(sessionStorage.getItem(INTRO_SEEN)).toBe("1");
    expect(html.style.getPropertyValue("--ki-top")).toMatch(/px$/);
    expect(parseFloat(html.style.getPropertyValue("--ki-far"))).toBeLessThan(0);
  });

  it("flies the logo onto the header's own, measured as it leaves, then hands over and cleans up", () => {
    const done = vi.fn();
    document.addEventListener("karman:intro-done", done);
    boot();
    vi.advanceTimersByTime(INTRO_FLY_AT - 1);
    expect(has("intro-out")).toBe(false);
    vi.advanceTimersByTime(1);
    expect(has("intro-out")).toBe(true);
    expect(flights).toHaveLength(1);
    // from its own box (330, 200, 620 wide) onto the header's (64, 30, 120 wide)
    expect(flights[0][1].transform).toBe(`translate(-266px,-170px) scale(${120 / 620})`);
    vi.advanceTimersByTime(INTRO_CLAIM_MS);
    expect(has("claim-go")).toBe(true);
    expect(has("claim-wait")).toBe(false);
    expect(has("intro-landed")).toBe(false);
    vi.advanceTimersByTime(INTRO_FLY_MS - INTRO_CLAIM_MS);
    // it lands when its flight has finished, not before
    expect(has("intro-landed")).toBe(false);
    anims[0].onfinish?.();
    expect(has("intro-landed")).toBe(true);
    vi.advanceTimersByTime(INTRO_OUT_MS - INTRO_FLY_MS);
    expect(has("intro-on")).toBe(false);
    expect(has("intro-out")).toBe(false);
    expect(has("intro-landed")).toBe(false);
    expect(has("claim-go")).toBe(true);
    expect(html.style.getPropertyValue("--ki-top")).toBe("");
    expect(done).toHaveBeenCalledTimes(1);
    document.removeEventListener("karman:intro-done", done);
  });

  it("lands on time even if the flight never reports its end", () => {
    boot();
    vi.advanceTimersByTime(INTRO_FLY_AT + INTRO_FLY_MS + 120);
    expect(has("intro-landed")).toBe(true);
  });

  it("takes the cover away on time even when a step of it fails", () => {
    document.getElementById("ki-fly")!.animate = () => {
      throw new Error("no animations here");
    };
    // and the hand-off itself breaks, before it can set its own ending
    const add = DOMTokenList.prototype.add;
    vi.spyOn(DOMTokenList.prototype, "add").mockImplementation(function (this: DOMTokenList, ...c) {
      if (c.includes("intro-out")) throw new Error("broken");
      add.apply(this, c);
    });
    boot();
    expect(() => vi.advanceTimersByTime(INTRO_FLY_AT)).toThrow("broken");
    expect(document.getElementById("ki-fly")?.dataset.fade).toBe("1");
    expect(has("intro-on")).toBe(true);
    vi.advanceTimersByTime(INTRO_FAILSAFE_MS);
    expect(has("intro-on")).toBe(false);
    expect(has("claim-wait")).toBe(false);
  });

  it("is over in under 3 seconds", () => {
    expect(INTRO_HOLD_MS + INTRO_FLY_AT + INTRO_OUT_MS).toBeLessThan(3000);
  });

  it("fades the logo where it is when the header's logo cannot be measured", () => {
    document.querySelector(".hd")?.remove();
    boot();
    vi.advanceTimersByTime(INTRO_FLY_AT);
    expect(flights).toHaveLength(0);
    expect(document.getElementById("ki-fly")?.dataset.fade).toBe("1");
    expect(has("intro-out")).toBe(true);
  });

  it("holds the letters out of sight until the browser is free, then lets them fall", () => {
    boot({ held: true });
    expect(has("intro-on")).toBe(true);
    expect(has("intro-go")).toBe(false);
    vi.advanceTimersByTime(INTRO_HOLD_MS);
    expect(has("intro-go")).toBe(true);
  });

  it("lets them fall as soon as six frames in a row came on time", () => {
    let next: FrameRequestCallback = () => {};
    boot({ held: true }, (f) => {
      next = f;
      return 0;
    });
    let at = 100;
    const frame = (gap: number) => next((at += gap));
    for (const gap of [16, 16, 16, 90, 16, 16, 16, 16, 16]) frame(gap);
    expect(has("intro-go")).toBe(false);
    frame(16);
    expect(has("intro-go")).toBe(true);
  });

  it("a click before they fall skips them for good", () => {
    boot({ held: true });
    window.dispatchEvent(new Event("click"));
    vi.advanceTimersByTime(INTRO_HOLD_MS + INTRO_FLY_AT);
    expect(has("intro-go")).toBe(false);
    expect(has("intro-on")).toBe(false);
  });

  it("does not play twice in one visit", () => {
    sessionStorage.setItem(INTRO_SEEN, "1");
    boot();
    expect(html.className).toBe("");
  });

  it("does not play under reduced motion", () => {
    boot({ reduce: true });
    expect(html.className).toBe("");
    expect(sessionStorage.getItem(INTRO_SEEN)).toBeNull();
  });

  it("does not play while the painting is held still", () => {
    localStorage.setItem("karman-motion", "off");
    boot();
    expect(html.className).toBe("");
  });

  it("a click skips at once and the words are there", () => {
    boot();
    vi.advanceTimersByTime(500);
    document.getElementById("skip")?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(has("intro-skip")).toBe(true);
    expect(has("claim-wait")).toBe(false);
    expect(has("claim-go")).toBe(false);
    vi.advanceTimersByTime(INTRO_SKIP_MS);
    expect(has("intro-on")).toBe(false);
    expect(has("intro-skip")).toBe(false);
    vi.advanceTimersByTime(INTRO_FLY_AT * 2);
    expect(has("intro-out")).toBe(false);
    expect(flights).toHaveLength(0);
  });

  it("a click in flight ends it too", () => {
    boot();
    vi.advanceTimersByTime(INTRO_FLY_AT + 200);
    window.dispatchEvent(new Event("wheel"));
    expect(has("intro-skip")).toBe(true);
    vi.advanceTimersByTime(INTRO_SKIP_MS);
    expect(has("intro-on")).toBe(false);
    expect(has("intro-landed")).toBe(false);
  });

  it("a scroll or a key skips, but Tab does not", () => {
    boot();
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab" }));
    expect(has("intro-skip")).toBe(false);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(has("intro-skip")).toBe(true);
    vi.runAllTimers();
    sessionStorage.clear();
    boot();
    window.dispatchEvent(new Event("wheel"));
    expect(has("intro-skip")).toBe(true);
  });

  it("leaves the page alone when storage is blocked", () => {
    const get = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    boot();
    expect(html.className).toBe("");
    get.mockRestore();
  });
});
