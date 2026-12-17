// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  INTRO_BOOT,
  INTRO_CLAIM_MS,
  INTRO_FONT_WAIT,
  INTRO_HOLD_AT,
  INTRO_HOLD_MAX,
  INTRO_MS,
  INTRO_OUT_MS,
  INTRO_SEEN,
  INTRO_SKIP_MS,
} from "./boot";

const html = document.documentElement;
/** Listeners the script put on window, so each test can take them off again. */
let added: [string, EventListenerOrEventListenerObject][] = [];

function boot({ reduce = false }: { reduce?: boolean } = {}) {
  window.matchMedia = ((q: string) => ({ matches: reduce, media: q })) as typeof window.matchMedia;
  new Function(INTRO_BOOT)();
}

const has = (c: string) => html.classList.contains(c);

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
  localStorage.clear();
  html.className = "";
  document.body.innerHTML = `<div id="ks" data-valley="ready"><button id="skip">Skip</button></div>`;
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
  vi.useRealTimers();
});

describe("home intro boot", () => {
  it("plays on the first visit: cover up, headline waiting", () => {
    boot();
    expect(has("intro-on")).toBe(true);
    expect(has("claim-wait")).toBe(true);
    expect(sessionStorage.getItem(INTRO_SEEN)).toBe("1");
    expect(has("intro-play")).toBe(false);
    vi.advanceTimersByTime(INTRO_FONT_WAIT);
    expect(has("intro-play")).toBe(true);
  });

  it("hands off to the valley, brings the headline in, then takes the cover away", () => {
    const asked = vi.fn();
    const done = vi.fn();
    document.addEventListener("karman:intro", asked);
    document.addEventListener("karman:intro-done", done);
    boot();
    vi.advanceTimersByTime(INTRO_FONT_WAIT + INTRO_MS);
    expect(has("intro-out")).toBe(true);
    expect(asked).toHaveBeenCalledTimes(1);
    expect(document.getElementById("ks")?.dataset.intro).toBe("1");
    expect(has("claim-wait")).toBe(true);
    vi.advanceTimersByTime(INTRO_CLAIM_MS);
    expect(has("claim-go")).toBe(true);
    expect(has("claim-wait")).toBe(false);
    vi.advanceTimersByTime(INTRO_OUT_MS);
    expect(has("intro-on")).toBe(false);
    expect(has("intro-out")).toBe(false);
    expect(has("claim-go")).toBe(true);
    expect(done).toHaveBeenCalledTimes(1);
    document.removeEventListener("karman:intro", asked);
    document.removeEventListener("karman:intro-done", done);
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

  it("a click skips at once: the words are there and the valley is not asked to open", () => {
    const asked = vi.fn();
    document.addEventListener("karman:intro", asked);
    boot();
    vi.advanceTimersByTime(INTRO_FONT_WAIT + 500);
    document.getElementById("skip")?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(has("intro-skip")).toBe(true);
    expect(has("claim-wait")).toBe(false);
    expect(has("claim-go")).toBe(false);
    vi.advanceTimersByTime(INTRO_SKIP_MS);
    expect(has("intro-on")).toBe(false);
    expect(has("intro-skip")).toBe(false);
    vi.advanceTimersByTime(INTRO_MS * 2);
    expect(has("intro-out")).toBe(false);
    expect(asked).not.toHaveBeenCalled();
    document.removeEventListener("karman:intro", asked);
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

  it("plays once: the typeface arriving after the start does not start it again", () => {
    boot();
    vi.advanceTimersByTime(INTRO_FONT_WAIT + INTRO_MS - 100);
    expect(has("intro-play")).toBe(true);
    expect(has("intro-out")).toBe(false);
    vi.advanceTimersByTime(100);
    expect(has("intro-out")).toBe(true);
  });

  it("holds on the sunrise while the valley is not drawn, and goes on once it is", () => {
    delete document.getElementById("ks")?.dataset.valley;
    boot();
    vi.advanceTimersByTime(INTRO_FONT_WAIT + INTRO_HOLD_AT);
    expect(has("intro-hold")).toBe(true);
    vi.advanceTimersByTime(500);
    expect(has("intro-out")).toBe(false);
    document.dispatchEvent(new Event("karman:valley-ready"));
    expect(has("intro-hold")).toBe(false);
    vi.advanceTimersByTime(INTRO_MS - INTRO_HOLD_AT);
    expect(has("intro-out")).toBe(true);
  });

  it("holds no longer than INTRO_HOLD_MAX when the valley never comes", () => {
    delete document.getElementById("ks")?.dataset.valley;
    boot();
    vi.advanceTimersByTime(INTRO_FONT_WAIT + INTRO_HOLD_AT + INTRO_HOLD_MAX);
    expect(has("intro-hold")).toBe(false);
    vi.advanceTimersByTime(INTRO_MS - INTRO_HOLD_AT);
    expect(has("intro-out")).toBe(true);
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
