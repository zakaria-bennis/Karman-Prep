// @vitest-environment jsdom
// The stopwatch's fire is lit a few milliseconds at a time, before its card is on the screen: a visitor who scrolls past
// quickly is not held up by it (founder's Mac, 2026-12-31).
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const fire = vi.hoisted(() => ({ steps: [] as number[], painted: 0 }));
vi.mock("./fire", () => ({
  FINE: 1,
  H: 10,
  WATCH: { x: 10, y: 10, r: 5 },
  Fire: class {
    /** One step takes 2 ms. */
    step() {
      fire.steps.push(performance.now());
      vi.advanceTimersByTime(2);
    }
    paint() {
      fire.painted++;
    }
  },
}));
import WayFire from "./WayFire";

let watched: { margin: string; tell: (isIntersecting: boolean) => void }[] = [];
let calm = false;
beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      "setTimeout",
      "clearTimeout",
      "performance",
      "requestAnimationFrame",
      "cancelAnimationFrame",
    ],
  });
  Object.assign(fire, { steps: [], painted: 0 });
  watched = [];
  calm = false;
  vi.stubGlobal("matchMedia", () => ({ matches: calm }));
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(tell: (e: { isIntersecting: boolean }[]) => void, o: { rootMargin: string }) {
        watched.push({
          margin: o.rootMargin,
          tell: (isIntersecting) => tell([{ isIntersecting }]),
        });
      }
      observe() {}
      disconnect() {}
    }
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    createImageData: () => ({ data: [] }),
    putImageData: () => {},
  } as never);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const near = () => watched.find((w) => w.margin === "250%")!;
const seen = () => watched.find((w) => w.margin === "80px")!;

it("is lit in short pieces while its card is still far off", async () => {
  render(<WayFire />);
  await vi.advanceTimersByTimeAsync(1000);
  expect(fire.steps).toHaveLength(0);
  await act(async () => near().tell(true));
  expect(fire.steps.length).toBeLessThanOrEqual(2);
  await vi.advanceTimersByTimeAsync(3000);
  expect(fire.steps).toHaveLength(150);
  expect(fire.painted).toBe(1);
  let inOne = 1;
  for (let i = 1; i < 150; i++) {
    inOne = fire.steps[i] - fire.steps[i - 1] > 2 ? 1 : inOne + 1;
    expect(inOne).toBeLessThanOrEqual(2);
  }
});

it("burns once its card is seen, and stands still for one who asked for less motion", async () => {
  for (const [less, burns] of [
    [false, true],
    [true, false],
  ]) {
    calm = less;
    Object.assign(fire, { steps: [], painted: 0 });
    watched = [];
    const { unmount } = render(<WayFire />);
    await act(async () => (near().tell(true), seen().tell(true)));
    await vi.advanceTimersByTimeAsync(4000);
    expect(fire.painted).toBeGreaterThan(0);
    expect(fire.steps.length > 150).toBe(burns);
    unmount();
  }
});
