// @vitest-environment jsdom
// The Library's scene is fetched when it is opened. When its download fails the still picture stays, every choice
// opens at once, and nothing is left hanging: no error nobody catches, and no book printed for nobody.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { PortalData } from "@/lib/portal/data";
import { behind, whenMade } from "@/lib/flight/hold";

vi.mock("server-only", () => ({}));
vi.mock("./play/usePlay", () => ({ usePlay: () => ({ layer: null, play: vi.fn() }) }));
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => false }));
const lost = () => Promise.reject(new Error("Loading chunk failed"));
const stop = vi.fn();
const press = vi.hoisted(() => ({ arrive: (_: unknown) => {} }));
vi.mock("./heroes/load", async (real) => ({
  ...(await real<typeof import("./heroes/load")>()),
  loadStage: async () => ({ createStage: vi.fn() }),
  loadMotion: async () => ({ gsap: {} }),
  loadScene: lost,
  loadPress: () => new Promise((done) => (press.arrive = done)),
}));

const { default: LibraryHero } = await import("./LibraryHero");
const { PortalDataProvider } = await import("./portalData");

const uncaught = vi.fn();
beforeEach(() => void process.on("unhandledRejection", uncaught));
afterEach(() => void process.off("unhandledRejection", uncaught));

it("keeps the still picture when the scene's code does not arrive", async () => {
  const pick = vi.fn();
  const { container, unmount } = render(
    <PortalDataProvider data={{ skills: {}, reinforce: [] } as unknown as PortalData}>
      <LibraryHero onPick={pick} onSkill={vi.fn()} />
    </PortalDataProvider>
  );
  await waitFor(() => expect(container.querySelector('[data-ready="still"]')).toBeTruthy());
  // the book's print arrives after all: it is stopped, for there is no scene to lay it on
  press.arrive({ startPress: () => ({ stop }) });
  await waitFor(() => expect(stop).toHaveBeenCalled());
  await new Promise((done) => setTimeout(done, 20));
  expect(uncaught).not.toHaveBeenCalled();
  // the page's own landscape, which waits for the scene to be made, is let go
  await whenMade(() => false);
  fireEvent.click(screen.getByRole("button", { name: "Full library, Math" }));
  expect(pick).toHaveBeenCalledWith("Math", false);
  unmount();
  expect(behind("page")).toBe(false);
});
