// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

/** What the browser calls its graphics card; null when it cannot draw in three dimensions at all. */
const drawsWith = (name: string | null) =>
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    (name && {
      getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 37446, loseContext() {} }),
      getParameter: () => name,
    }) as never
  );

async function visit({
  still = false,
  kept = {} as Record<string, string>,
  card = "Apple GPU" as string | null,
} = {}) {
  vi.resetModules();
  const { GALLERY_BOOT, walks } = await import("./boot");
  drawsWith(card);
  document.body.innerHTML = '<section id="top"></section>';
  localStorage.clear();
  Object.entries(kept).forEach(([k, v]) => localStorage.setItem(k, v));
  vi.stubGlobal("matchMedia", () => ({ matches: still }));
  new Function(GALLERY_BOOT)();
  const booted = "walk" in document.getElementById("top")!.dataset;
  /* the script and the function the page falls back on always agree */
  expect(walks()).toBe(booted);
  return booted;
}

const READ_KEY = "karman-research-read";

describe("whether the research is walked or read", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("walks when nothing asks for stillness", async () => expect(await visit()).toBe(true));
  it("reads when the device asks for less motion", async () =>
    expect(await visit({ still: true })).toBe(false));
  it("reads when the footer's button holds motion", async () =>
    expect(await visit({ kept: { "karman-motion": "off" } })).toBe(false));
  it("keeps the visitor's choice to read", async () =>
    expect(await visit({ kept: { [READ_KEY]: "1" } })).toBe(false));
  it("reads where there is no graphics card, or only a pretended one", async () => {
    expect(await visit({ card: null })).toBe(false);
    expect(await visit({ card: "ANGLE (Google, Vulkan (SwiftShader Device), SwiftShader)" })).toBe(
      false
    );
  });
});
