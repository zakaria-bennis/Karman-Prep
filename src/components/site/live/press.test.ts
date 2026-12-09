// @vitest-environment jsdom
// A pressed gold button lets go when its next page cannot be coming any more (press.ts): never left
// shrunk and dead until a reload (review of PR 486).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("thinking-orbs", () => ({ ThinkingOrb: () => null }));

import { PRESS_CEILING_MS, watchPresses } from "./press";

let stop: AbortController;
let press: (b: HTMLElement) => void;
const button = () => document.querySelector<HTMLElement>("a.btn")!;
const pressed = () => button().getAttribute("aria-busy") === "true";
let visibility: DocumentVisibilityState = "visible";

beforeEach(() => {
  vi.useFakeTimers();
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => visibility });
  document.body.innerHTML =
    '<div id="ks"><a class="btn" href="/portal"><span class="lb">Go to your portal</span><span class="go">→</span></a></div>';
  stop = new AbortController();
  press = watchPresses(document.getElementById("ks")!, stop.signal);
});
afterEach(() => {
  stop.abort();
  vi.useRealTimers();
});

describe("a pressed button link", () => {
  it("stays pressed while the next page is on its way", () => {
    press(button());
    vi.advanceTimersByTime(PRESS_CEILING_MS - 100);
    expect(pressed()).toBe(true);
  });

  it("lets go after the ceiling: Stop pressed, or a link that answered with a download", () => {
    press(button());
    vi.advanceTimersByTime(PRESS_CEILING_MS);
    expect(pressed()).toBe(false);
    expect(button().querySelector(".lb")!.textContent).toBe("Go to your portal");
  });

  it("lets go when the tab comes back into view", () => {
    press(button());
    visibility = "hidden";
    document.dispatchEvent(new Event("visibilitychange"));
    expect(pressed()).toBe(true);
    visibility = "visible";
    document.dispatchEvent(new Event("visibilitychange"));
    expect(pressed()).toBe(false);
  });

  it("lets go when the page shows again from the browser's cache", () => {
    press(button());
    window.dispatchEvent(new Event("pageshow"));
    expect(pressed()).toBe(false);
  });

  it("stops listening once the page's behaviour is gone", () => {
    press(button());
    stop.abort();
    vi.advanceTimersByTime(PRESS_CEILING_MS);
    window.dispatchEvent(new Event("pageshow"));
    expect(pressed()).toBe(true);
  });
});
