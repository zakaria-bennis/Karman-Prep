// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { GALLERY_BOOT, READ_KEY, walks } from "./boot";

function visit({ still = false, kept = {} as Record<string, string> } = {}) {
  document.body.innerHTML = '<div id="ks"><section id="top"></section></div>';
  localStorage.clear();
  Object.entries(kept).forEach(([k, v]) => localStorage.setItem(k, v));
  vi.stubGlobal("matchMedia", () => ({ matches: still }));
  new Function(GALLERY_BOOT)();
  const booted = "walk" in document.getElementById("top")!.dataset;
  /* the page's frame says the same, for its bar and its footer */
  expect("walking" in document.getElementById("ks")!.dataset).toBe(booted);
  /* the script and the function the page falls back on always agree */
  expect(walks()).toBe(booted);
  return booted;
}

describe("whether the research is walked or read", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("walks when nothing asks for stillness", () => expect(visit()).toBe(true));
  it("reads when the device asks for less motion", () =>
    expect(visit({ still: true })).toBe(false));
  it("reads when the footer's button holds motion", () => {
    expect(visit({ kept: { "karman-motion": "still" } })).toBe(false);
    expect(visit({ kept: { "karman-motion": "off" } })).toBe(false);
  });
  it("keeps the visitor's choice to read", () =>
    expect(visit({ kept: { [READ_KEY]: "1" } })).toBe(false));
});
