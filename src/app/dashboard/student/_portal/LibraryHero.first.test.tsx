// @vitest-environment jsdom
// The Library answers before its scene stands (speed, 2026-12-26: on a slow phone the name and the signs came with the
// scene, sixteen seconds in; now with the page itself). Here the scene is forever being built.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import sharp from "sharp";
import { expect, it, vi } from "vitest";
import type { PortalData } from "@/lib/portal/data";
import { behind } from "@/lib/flight/hold";

vi.mock("server-only", () => ({}));
vi.mock("./play/usePlay", () => ({ usePlay: () => ({ layer: null, play: vi.fn() }) }));
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => false }));
const dispose = vi.fn();
const card = vi.hoisted(() => ({ none: false }));
vi.mock("./heroes/stage", () => ({
  createStage: () => {
    if (card.none) throw new Error("no graphics card");
    return { start: vi.fn(), dispose };
  },
}));
const scene = vi.hoisted(() => ({ takePages: vi.fn(() => new Promise(() => {})), build: vi.fn() }));
vi.mock("./heroes/splitSky", () => scene);
const stop = vi.fn();
vi.mock("./heroes/press", () => ({ startPress: () => ({ stop }) }));

const { default: LibraryHero } = await import("./LibraryHero");
const { PortalDataProvider } = await import("./portalData");

it("opens a subject while the scene is still being built, and puts away what was begun", async () => {
  const pick = vi.fn();
  const { unmount } = render(
    <PortalDataProvider data={{ skills: {}, reinforce: [] } as unknown as PortalData}>
      <LibraryHero onPick={pick} onSkill={vi.fn()} />
    </PortalDataProvider>
  );
  // the portal's landscape rests under it from the first moment
  expect(behind("page")).toBe(true);
  await waitFor(() => expect(scene.takePages).toHaveBeenCalled());
  fireEvent.click(screen.getByRole("button", { name: "Full library, Math" }));
  expect(pick).toHaveBeenCalledWith("Math", false);
  unmount();
  expect(scene.build).not.toHaveBeenCalled();
  expect(dispose).toHaveBeenCalledOnce();
  expect(stop).toHaveBeenCalledOnce();
  expect(behind("page")).toBe(false);
});

it("with no graphics card the still picture stays, uncovered, and every choice opens at once", async () => {
  card.none = true;
  stop.mockClear();
  const pick = vi.fn();
  const { container, unmount } = render(
    <PortalDataProvider data={{ skills: {}, reinforce: [] } as unknown as PortalData}>
      <LibraryHero onPick={pick} onSkill={vi.fn()} />
    </PortalDataProvider>
  );
  await waitFor(() => expect(container.querySelector('[data-ready="still"]')).toBeTruthy());
  expect(container.querySelector("[data-covered]")).toBeNull();
  // the book is not printed for nobody
  expect(stop).toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Full library, Math" }));
  expect(pick).toHaveBeenCalledWith("Math", false);
  unmount();
  card.none = false;
});

it("never hides the name or the signs, or refuses a press, until the scene is ready", () => {
  const css = readFileSync(join(import.meta.dirname, "hero.module.css"), "utf8");
  expect(css).not.toMatch(/:not\(\[data-ready\]\)/);
  for (const [, rule, body] of css.matchAll(/([^{}]*data-ready[^{}]*)\{([^}]*)\}/g))
    expect(`${rule}${body}`).not.toMatch(/heading|plaque|pointer-events/);
});

it("keeps the first picture small enough to travel inside the styles", () => {
  const css = readFileSync(join(import.meta.dirname, "firstSky.module.css"), "utf8");
  expect(css.length).toBeLessThan(6000);
});

it("the name reads on the first picture, which stays where the scene cannot be drawn", async () => {
  const css = readFileSync(join(import.meta.dirname, "firstSky.module.css"), "utf8");
  const pictures = [...css.matchAll(/base64,([A-Za-z0-9+/=]+)/g)];
  const light = (rgb: number[]) => {
    const [r, g, b] = rgb.map((v) => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ink = light([0x1d, 0x1a, 0x22]);
  expect(pictures).toHaveLength(2);
  // where the name stands, as shares of the screen: a laptop, then a phone
  const spots = [
    { left: 0.06, right: 0.25, bottom: 0.12 },
    { left: 0.02, right: 0.4, bottom: 0.08 },
  ];
  for (const [i, [, data]] of pictures.entries()) {
    const { data: px, info } = await sharp(Buffer.from(data, "base64"))
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const { left, right, bottom } = spots[i];
    for (let y = 0; y < info.height * bottom; y++)
      for (let x = Math.floor(info.width * left); x < info.width * right; x++) {
        const at = (y * info.width + x) * 3;
        expect((light([...px.subarray(at, at + 3)]) + 0.05) / (ink + 0.05)).toBeGreaterThan(4.5);
      }
  }
});
