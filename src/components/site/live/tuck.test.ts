// @vitest-environment jsdom
// The light and dark button on a phone: away while the page moves, back a moment after it rests.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { REST_MS, tuckWhileScrolling } from "./tuck";

let ks: HTMLElement;
let ac: AbortController;
const scrollTo = (y: number) => {
  Object.defineProperty(window, "scrollY", { value: y, configurable: true });
  window.dispatchEvent(new Event("scroll"));
};
const away = () => ks.hasAttribute("data-scrolling");

beforeEach(() => {
  vi.useFakeTimers();
  scrollTo(0);
  ks = document.createElement("div");
  ac = new AbortController();
  tuckWhileScrolling(ks, ac.signal);
});
afterEach(() => {
  ac.abort();
  vi.useRealTimers();
});

it("goes with the first real movement and comes back once the page has rested", () => {
  scrollTo(40);
  expect(away()).toBe(true);
  vi.advanceTimersByTime(REST_MS - 1);
  expect(away()).toBe(true);
  vi.advanceTimersByTime(1);
  expect(away()).toBe(false);
});

it("stays away where it would lie on something to press, and only there", () => {
  const theme = document.createElement("button");
  theme.className = "theme";
  const link = document.createElement("a");
  link.href = "/practice";
  const words = document.createElement("p");
  ks.append(theme, link, words);
  vi.stubGlobal("innerWidth", 320);
  let under: Element[] = [theme, link];
  document.elementsFromPoint = () => under;
  scrollTo(40);
  vi.advanceTimersByTime(REST_MS);
  expect(away()).toBe(true);
  under = [theme, words];
  scrollTo(90);
  vi.advanceTimersByTime(REST_MS);
  expect(away()).toBe(false);
  vi.unstubAllGlobals();
});

it("stays away through the short pauses between two flicks", () => {
  scrollTo(40);
  for (const y of [90, 140, 141]) {
    vi.advanceTimersByTime(REST_MS - 40);
    scrollTo(y);
    expect(away()).toBe(true);
  }
});

it("stays put for a nudge of a pixel or two, and when the page is left", () => {
  scrollTo(2);
  expect(away()).toBe(false);
  scrollTo(60);
  ac.abort();
  expect(away()).toBe(false);
});
