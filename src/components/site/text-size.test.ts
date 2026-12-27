// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TEXT_SIZE_BOOT } from "./text-size";

const OWN = "width=device-width, initial-scale=1";
const tags = () =>
  [...document.querySelectorAll('meta[name="viewport"]')].map((m) => m.getAttribute("content"));

/** Runs the script on a phone 440 points wide whose system body text is `px` high. */
function run(px: number) {
  vi.stubGlobal("screen", { width: 440, height: 956 });
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("getComputedStyle", () => ({ fontSize: `${px}px` }));
  new Function(TEXT_SIZE_BOOT)();
}

describe("the reader's text size", () => {
  beforeEach(() => {
    document.head.innerHTML = `<meta name="viewport" content="${OWN}">`;
  });
  afterEach(() => vi.unstubAllGlobals());

  it("changes nothing at the usual size", () => {
    run(17);
    expect(tags()).toEqual([OWN]);
  });

  it("leaves the page's own tag alone, so React adds no second one, and puts its own last", () => {
    run(23);
    expect(tags()).toEqual([OWN, "width=338"]);
  });
});
