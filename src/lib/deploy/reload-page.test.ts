// @vitest-environment jsdom
// The browser side of the deploy reload (skew.ts): once, never during a quiz or exam, never while
// the page is leaving for another page, and a stopped reload is forgotten after RELOAD_SETTLE_MS.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  LEAVING_MS,
  RELOAD_KEY,
  RELOAD_SETTLE_MS,
  forgetReloadState,
  isSkewError,
  pageReload,
  quizOnScreen,
  recoverFromSkew,
  reloadPageOnce,
} from "./skew";

/* the Navigation API (Safari, Chrome): jsdom has none, so a stand-in, in place before the first watch */
const navigation = new EventTarget();
Object.defineProperty(window, "navigation", { value: navigation, configurable: true });
const navigate = (sameDocument: boolean) =>
  navigation.dispatchEvent(Object.assign(new Event("navigate"), { destination: { sameDocument } }));

const reload = vi.fn();
const chunk = Object.assign(new Error("Failed to load chunk /_next/static/chunks/a.js"), {
  name: "ChunkLoadError",
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(10_000_000);
  reload.mockReset();
  pageReload.run = reload;
  sessionStorage.clear();
  forgetReloadState();
  document.body.innerHTML = "";
});

afterEach(() => {
  vi.useRealTimers();
});

describe("reloadPageOnce", () => {
  it("reloads once and remembers it", () => {
    expect(reloadPageOnce()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(RELOAD_KEY)).toBe("10000000");
  });

  it("tells a second error while the reload is on its way that it reloaded, without reloading again", () => {
    reloadPageOnce();
    expect(reloadPageOnce()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("forgets a reload that never happened (a leave prompt answered stay) after RELOAD_SETTLE_MS", () => {
    reloadPageOnce();
    vi.advanceTimersByTime(RELOAD_SETTLE_MS);
    // the page is still here: no claim of a reload under way, and no second reload within the gap
    expect(reloadPageOnce()).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("forgets an asked reload when the page shows again", () => {
    reloadPageOnce();
    window.dispatchEvent(new Event("pageshow"));
    expect(reloadPageOnce()).toBe(false);
  });

  it("never reloads while a quiz or exam is on screen", () => {
    document.body.innerHTML = '<div data-quiz-shell=""></div>';
    expect(quizOnScreen()).toBe(true);
    expect(reloadPageOnce()).toBe(false);
    expect(reloadPageOnce({ quizShown: false })).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("never reloads while the page is leaving for another (sign-in, checkout)", () => {
    reloadPageOnce({ quizShown: false }); // the listeners are in place from here
    forgetReloadState();
    sessionStorage.clear();
    reload.mockReset();
    window.dispatchEvent(new Event("beforeunload"));
    expect(reloadPageOnce()).toBe(false);
    vi.advanceTimersByTime(LEAVING_MS);
    expect(reloadPageOnce()).toBe(true);
  });

  it("never reloads over a link opening another page (Safari fires no beforeunload until it answers)", () => {
    reloadPageOnce({ quizShown: false }); // the listeners are in place from here
    forgetReloadState();
    sessionStorage.clear();
    reload.mockReset();
    navigate(false);
    expect(reloadPageOnce()).toBe(false);
    window.dispatchEvent(new Event("pageshow"));
    // a page change inside the app stays in this document: a reload is still allowed
    navigate(true);
    expect(reloadPageOnce()).toBe(true);
  });

  it("may reload again once the student stayed and the page showed again", () => {
    reloadPageOnce();
    forgetReloadState();
    sessionStorage.clear();
    reload.mockReset();
    window.dispatchEvent(new Event("pagehide"));
    expect(reloadPageOnce()).toBe(false);
    window.dispatchEvent(new Event("pageshow"));
    expect(reloadPageOnce()).toBe(true);
  });
});

describe("a cut-off server answer", () => {
  const cut = new Error("Connection closed.");

  it("counts only on the error screens, never for the window-wide listener", () => {
    expect(isSkewError(cut)).toBe(false);
    expect(isSkewError(cut, { cutOff: true })).toBe(true);
    expect(recoverFromSkew(cut)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });

  it("while a chunk error reloads from the listener", () => {
    expect(recoverFromSkew(chunk)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
