// @vitest-environment jsdom
// The Reduce motion choice, pressed while things move: everything goes to its resting position, at whatever moment it
// is pressed, and moves again when it is taken back.
import { act, renderHook } from "@testing-library/react";
import { gsap } from "gsap";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

/** The device's own setting, which a test can change while the page is open. */
const device = { still: false, hear: new Set<() => void>() };
vi.stubGlobal("matchMedia", () => ({
  get matches() {
    return device.still;
  },
  addEventListener: (_: string, fn: () => void) => device.hear.add(fn),
  removeEventListener: (_: string, fn: () => void) => device.hear.delete(fn),
}));
const { glide, MOTION_KEY, onStill, prefersStill, setStillChosen, STILL_ATTR, stillChosen } =
  await import("./motion");
const { useStill } = await import("./useStill");

/** GSAP is on this page, so the news waits for its movements to end. */
const told = () => new Promise((go) => setTimeout(go, 20));
const press = async (still: boolean) => {
  setStillChosen(still);
  await told();
};

const root = document.documentElement;
beforeEach(() => localStorage.clear());
afterEach(() => {
  device.still = false;
  setStillChosen(false);
  document.getAnimations = () => [];
});

it("is one choice, which the website's older one still counts for", () => {
  expect(prefersStill()).toBe(false);
  localStorage.setItem(MOTION_KEY, "off");
  expect(stillChosen()).toBe(true);
  setStillChosen(true);
  expect(localStorage.getItem(MOTION_KEY)).toBe("still");
  expect(root.hasAttribute(STILL_ATTR)).toBe(true);
  setStillChosen(false);
  expect(localStorage.getItem(MOTION_KEY)).toBeNull();
  expect(root.hasAttribute(STILL_ATTR)).toBe(false);
});

it("is noticed while the page is open, from the switch, the device and another tab", async () => {
  const { result } = renderHook(() => useStill());
  const landscape = vi.fn();
  document.addEventListener("karman:motion", landscape);
  expect(result.current).toBe(false);
  await act(() => press(true));
  expect(result.current).toBe(true);
  expect(landscape.mock.lastCall![0].detail).toBe(true);
  await act(() => press(false));
  expect(result.current).toBe(false);

  device.still = true;
  await act(async () => (device.hear.forEach((fn) => fn()), await told()));
  expect(result.current).toBe(true);
  device.still = false;
  await act(async () => (device.hear.forEach((fn) => fn()), await told()));
  expect(result.current).toBe(false);

  localStorage.setItem(MOTION_KEY, "still");
  await act(async () => {
    window.dispatchEvent(new StorageEvent("storage", { key: MOTION_KEY }));
    await told();
  });
  expect(result.current).toBe(true);
  document.removeEventListener("karman:motion", landscape);
});

it("tells what draws itself to rest, and not when motion comes back", async () => {
  const rest = vi.fn();
  const off = onStill(rest);
  await press(true);
  expect(rest).toHaveBeenCalledTimes(1);
  await press(false);
  expect(rest).toHaveBeenCalledTimes(1);
  off();
  await press(true);
  expect(rest).toHaveBeenCalledTimes(1);
});

it("ends the browser's own animations, and starts the style sheets' loops over when motion is back", () => {
  const made = (endTime: number, more = {}) => ({
    playState: "running",
    effect: { getComputedTiming: () => ({ endTime }) },
    finish: vi.fn(),
    cancel: vi.fn(),
    currentTime: 740,
    ...more,
  });
  const waddle = made(1150);
  const sway = made(Infinity);
  const sheet = made(Infinity, { animationName: "breathe" });
  document.getAnimations = () => [waddle, sway, sheet] as unknown as Animation[];
  setStillChosen(true);
  expect(waddle.finish).toHaveBeenCalledOnce();
  expect(sway.cancel).toHaveBeenCalledOnce();
  expect(sheet.finish.mock.calls.length + sheet.cancel.mock.calls.length).toBe(0);
  setStillChosen(false);
  expect(sheet.currentTime).toBe(0);
});

it.each([0.05, 0.3, 0.55, 0.95])("ends GSAP's, pressed %s of the way through", async (moment) => {
  const number = { at: 0 };
  const eyelid = { shut: 0 };
  const waiting = { at: 0 };
  const done = vi.fn();
  const count = gsap.timeline({ onComplete: done }).to(number, { at: 100, duration: 2 });
  const blink = gsap.to(eyelid, { shut: 1, duration: 2, repeat: -1, yoyo: true });
  // a component that drops its movement as soon as it hears leaves it finished
  const off = onStill(() => count.kill());
  const paused = gsap.to(waiting, { at: 1, duration: 2, paused: true });
  count.progress(moment);
  blink.progress(moment);
  expect(number.at).toBeGreaterThan(0);
  expect(eyelid.shut).toBeGreaterThan(0);
  setStillChosen(true);
  await vi.waitFor(() => expect(number.at).toBe(100));
  expect(eyelid.shut).toBe(0);
  expect(done).toHaveBeenCalledOnce();
  expect(waiting.at).toBe(0);
  off();
  paused.kill();
});

it("a page glides to a place in itself, and is there at once while less motion is asked for", async () => {
  expect(glide()).toBe("smooth");
  await press(true);
  expect(glide()).toBe("auto");
  await press(false);
  device.still = true;
  expect(glide()).toBe("auto");
  device.still = false;
});
