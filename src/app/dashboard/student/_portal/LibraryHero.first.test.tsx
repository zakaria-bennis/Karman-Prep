// @vitest-environment jsdom
// The Library answers before its scene stands (speed, 2026-12-26: on a slow phone the name and the signs came with the
// scene, sixteen seconds in; now with the page itself). Here the scene is forever being built.
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import sharp from "sharp";
import { renderToString } from "react-dom/server";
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
  expect(document.querySelector("picture")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Full library, Math" }));
  expect(pick).toHaveBeenCalledWith("Math");
  unmount();
  expect(scene.build).not.toHaveBeenCalled();
  expect(dispose).toHaveBeenCalledOnce();
  expect(stop).toHaveBeenCalledOnce();
  expect(behind("page")).toBe(false);
});

it("with no graphics card it ends on a sharp still, uncovered, and every choice opens at once", async () => {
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
  // the scene at rest, whole, shown once it has all arrived: until then the soft first picture
  const stills = () => [...container.querySelectorAll("picture")];
  const files = (still: Element) =>
    [...still.querySelectorAll("source, img")].map(
      (e) => e.getAttribute("srcset") ?? e.getAttribute("src")
    );
  expect(stills().map(files)).toEqual([
    ["/library/still/wide.webp", "/library/still/tablet.webp", "/library/still/phone.webp"],
  ]);
  const picture = stills()[0].querySelector("img")!;
  expect(picture.dataset.here).toBeUndefined();
  fireEvent.load(picture);
  expect(picture.dataset.here).toBe("true");
  // an open subject has its own, as the scene moves its book or its observatory out of the lists' way
  fireEvent.click(screen.getByRole("button", { name: "Math skills" }));
  expect(stills()).toHaveLength(2);
  expect(files(stills()[1])[0]).toBe("/library/still/wide-math.webp");
  // every one of them is there, and light enough for a phone's or a laptop's connection
  for (const shape of ["wide", "tablet", "phone"])
    for (const half of ["", "-reading", "-math"]) {
      const file = `public/library/still/${shape}${half}.webp`;
      expect(existsSync(file), file).toBe(true);
      expect(statSync(file).size, file).toBeLessThan(shape === "phone" ? 150_000 : 350_000);
    }
  fireEvent.click(screen.getByRole("button", { name: "Full library, Math" }));
  expect(pick).toHaveBeenCalledWith("Math");
  unmount();
  card.none = false;
});

it("the page as it is sent holds no sharp still: nothing is fetched before it is needed", () => {
  const html = renderToString(
    <PortalDataProvider data={{ skills: {}, reinforce: [] } as unknown as PortalData}>
      <LibraryHero onPick={vi.fn()} onSkill={vi.fn()} />
    </PortalDataProvider>
  );
  expect(html).toContain("Library");
  expect(html).not.toContain("/library/still/");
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

it("the name reads on the first picture, and on the sharp still that follows it", async () => {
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
  const stills = ["wide", "phone"].map((shape) => `public/library/still/${shape}.webp`);
  for (const [n, from] of [
    ...pictures.map(([, data]) => Buffer.from(data, "base64")),
    ...stills,
  ].entries()) {
    const i = n % 2;
    const { data: px, info } = await sharp(from)
      .resize({ width: 64 })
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
