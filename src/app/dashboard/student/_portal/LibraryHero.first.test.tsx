// @vitest-environment jsdom
// The Library answers before its scene stands (speed, 2026-12-26: on a slow phone the name and the signs came with the
// scene, sixteen seconds in; now with the page itself). Here the scene is forever being built.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { PortalData } from "@/lib/portal/data";
import { behind } from "@/lib/flight/hold";

vi.mock("server-only", () => ({}));
vi.mock("./play/usePlay", () => ({ usePlay: () => ({ layer: null, play: vi.fn() }) }));
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => false }));
const dispose = vi.fn();
vi.mock("./heroes/stage", () => ({ createStage: () => ({ start: vi.fn(), dispose }) }));
const scene = vi.hoisted(() => ({ prepare: vi.fn(() => new Promise(() => {})), build: vi.fn() }));
vi.mock("./heroes/splitSky", () => scene);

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
  await waitFor(() => expect(scene.prepare).toHaveBeenCalled());
  fireEvent.click(screen.getByRole("button", { name: "Full library, Math" }));
  expect(pick).toHaveBeenCalledWith("Math");
  unmount();
  expect(scene.build).not.toHaveBeenCalled();
  expect(dispose).toHaveBeenCalledOnce();
  expect(behind("page")).toBe(false);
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
