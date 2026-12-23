// @vitest-environment jsdom
// The page's one live place (lib/places/stage.ts): the backdrop mounted last shows it, it goes back to the one
// before, and it is put away only after no screen has taken it for a while. jsdom draws nothing, so the places
// are stood in for.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { PLACES } from "@/lib/places/places";
import { PLACE_COUNT } from "@/lib/places/visit";

const place = { size: vi.fn(), draw: vi.fn(), finish: vi.fn(), dispose: vi.fn() };
const load = vi.fn(async () => place);
let still = false;
const leavers: (() => void)[] = [];

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
  vi.clearAllMocks();
  still = false;
  document.body.innerHTML = "";
  document.documentElement.setAttribute("data-kp-mode", "dark");
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: still && q.includes("reduced-motion"),
    addEventListener() {},
  }));
  vi.doMock("@/lib/places/places", () => ({
    PLACES: [{ name: "one", load: async () => ({ load }) }],
  }));
});
afterEach(() => {
  for (const leave of leavers.splice(0)) leave();
  vi.advanceTimersByTime(10_000);
  vi.doUnmock("@/lib/places/places");
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function backdrop() {
  const el = document.createElement("div");
  document.body.append(el);
  return el;
}
async function show(host: HTMLElement) {
  const { showPlace } = await import("@/lib/places/stage");
  const leave = showPlace(host);
  leavers.push(leave);
  await vi.advanceTimersByTimeAsync(200);
  return leave;
}
const stageIn = (host: HTMLElement) => host.querySelector(".kp-place-stage");

describe("the live place", () => {
  it("draws the place in the page's own light, then shows it", async () => {
    const host = backdrop();
    await show(host);
    expect(place.draw).toHaveBeenCalled();
    expect(place.draw.mock.calls[0][0]).toMatchObject({ time: 0, day: 0 });
    expect(host.hasAttribute("data-painted")).toBe(true);
  });

  it("turns the light when the mode changes, and never jumps in time", async () => {
    await show(backdrop());
    document.documentElement.setAttribute("data-kp-mode", "light");
    await vi.advanceTimersByTimeAsync(2000);
    const moments = place.draw.mock.calls.map(([m]) => m as { time: number; day: number });
    expect(moments.some((m) => m.day > 0.1 && m.day < 0.9)).toBe(true);
    expect(moments.at(-1)!.day).toBe(1);
    for (let i = 1; i < moments.length; i++) {
      const step = moments[i].time - moments[i - 1].time;
      expect(step).toBeGreaterThanOrEqual(0);
      expect(step).toBeLessThanOrEqual(0.1);
    }
  });

  it("moves to a quiz over the portal and back, loaded once", async () => {
    const portal = backdrop();
    const quiz = backdrop();
    await show(portal);
    const leave = await show(quiz);
    expect(stageIn(quiz)).not.toBeNull();
    expect(quiz.hasAttribute("data-painted")).toBe(true);
    leave();
    expect(stageIn(portal)).not.toBeNull();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("waits a moment for the next screen, then puts the place away", async () => {
    const leave = await show(backdrop());
    leave();
    await vi.advanceTimersByTimeAsync(1000);
    expect(place.dispose).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(4000);
    expect(place.dispose).toHaveBeenCalledTimes(1);
  });

  it("loads nothing under Reduce motion", async () => {
    still = true;
    const host = backdrop();
    await show(host);
    expect(load).not.toHaveBeenCalled();
    expect(host.hasAttribute("data-painted")).toBe(false);
  });
});

describe("the places' files", () => {
  const css = readFileSync("src/components/portal/places.css", "utf8");
  it("counts the places where the page's first script does", () => {
    expect(PLACES.length).toBe(PLACE_COUNT);
  });
  it.each(PLACES.map((p, i) => [p.name, i] as const))(
    "%s has its stills and credits",
    (name, i) => {
      const files = readdirSync(`public/places/${name}`);
      expect(files).toContain("CREDITS.md");
      for (const light of ["day", "night"])
        for (const end of ["", "-phone"]) {
          const url = `/places/${name}/still-${light}${end}.webp`;
          expect(existsSync(`public${url}`)).toBe(true);
          expect(css).toContain(url);
        }
      if (i > 0) expect(css).toContain(`[data-kp-visit="${i}"]`);
    }
  );
});
