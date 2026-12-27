// @vitest-environment jsdom
// The page's one live place (lib/places/stage.ts): the backdrop mounted last shows it, it goes back to the one
// before, and it is put away only after no screen has taken it for a while. jsdom draws nothing, so the places
// are stood in for.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { PLACES } from "@/lib/places/places";
import { STILLS } from "@/lib/places/today";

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
  vi.stubGlobal("WebGL2RenderingContext", class {}); // a browser with 3D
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

  it("fetches nothing in a browser without 3D: the still stays", async () => {
    vi.stubGlobal("WebGL2RenderingContext", undefined);
    const host = backdrop();
    await show(host);
    expect(load).not.toHaveBeenCalled();
    expect(host.hasAttribute("data-painted")).toBe(false);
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

  it("is the new day's place in a tab left open overnight, and stays put before that", async () => {
    const root = document.documentElement;
    const back = () => document.dispatchEvent(new Event("visibilitychange"));
    vi.setSystemTime(new Date(2026, 11, 31, 23));
    root.setAttribute("data-kp-place", "0");
    const host = backdrop();
    await show(host);
    vi.setSystemTime(new Date(2027, 0, 1, 2));
    back();
    expect(root.getAttribute("data-kp-place")).toBe("0");
    vi.setSystemTime(new Date(2027, 0, 1, 8));
    back();
    await vi.advanceTimersByTimeAsync(200);
    expect(root.getAttribute("data-kp-place")).toBe("1");
    expect(root.style.getPropertyValue("--still-day")).toContain(`/places/${PLACES[1].name}/`);
    expect(place.dispose).toHaveBeenCalledTimes(1);
    expect(load).toHaveBeenCalledTimes(2);
    expect(host.querySelectorAll(".kp-place-stage")).toHaveLength(1);
    expect(host.hasAttribute("data-painted")).toBe(true);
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
  it("shows the first place's stills when the page names none", () => {
    for (const end of STILLS) expect(css).toContain(`/places/${PLACES[0].name}/still-${end}.webp`);
  });
  it.each(PLACES.map((p) => [p.name] as const))("%s has its stills and credits", (name) => {
    const files = readdirSync(`public/places/${name}`);
    expect(files).toContain("CREDITS.md");
    for (const end of STILLS) expect(files).toContain(`still-${end}.webp`);
  });
});
