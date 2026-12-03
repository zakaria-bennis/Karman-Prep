// @vitest-environment jsdom
// Endless mode's start page on a phone and wider (founder, 2026-12-03: "the entire image for endless
// mode does not need to be displayed on mobile"): a phone never draws the river, and says in a line
// what the run is.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { EndlessStart } from "./EndlessStart";

const mocks = vi.hoisted(() => ({ best: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("./portalData", () => ({ usePortalData: () => ({}) }));
vi.mock("@/app/learn/play-actions", () => ({ actionEndlessBest: mocks.best }));
vi.mock("./play/usePlay", () => ({ usePlay: () => ({ layer: null, play: vi.fn() }) }));
vi.mock("@/lib/painting/motion", () => ({ prefersStill: () => true }));
vi.mock("./WorldWindow", () => ({ WorldWindow: () => <canvas data-testid="river" /> }));

/** The browser's answer to every media query: a phone's width, or not. */
function screenIs(phone: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: query.includes("max-width: 639px") ? phone : false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
}

beforeEach(() => {
  mocks.best.mockResolvedValue({ ok: true, value: { run: 12, when: "2026-11-18T12:00:00Z" } });
});
afterEach(cleanup);

describe("Endless start", () => {
  it("on a phone: no river, a header saying what the run is, the best run, and Start", async () => {
    screenIs(true);
    render(<EndlessStart run={{ kind: "section", name: "Math" }} />);
    expect(screen.queryByTestId("river")).toBeNull();
    expect(screen.getByRole("heading", { level: 2, name: "Math" })).toBeTruthy();
    expect(screen.getByText("Section endless")).toBeTruthy();
    expect(
      screen.getByText("Answer one question after another until your third miss.")
    ).toBeTruthy();
    expect(await screen.findByText("12 in a row")).toBeTruthy();
    expect(screen.getByText("3 misses end the run")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Start endless" })).toBeTruthy();
  });

  it("wider than a phone: the river and the best run's card, as before", async () => {
    screenIs(false);
    render(<EndlessStart run={{ kind: "section", name: "Math" }} />);
    expect(screen.getByTestId("river")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "Math" })).toBeTruthy();
    expect(
      screen.queryByText("Answer one question after another until your third miss.")
    ).toBeNull();
    expect(await screen.findByText("12 in a row")).toBeTruthy();
    expect(screen.getByText("Set on")).toBeTruthy();
  });
});
