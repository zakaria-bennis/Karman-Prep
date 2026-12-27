// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { show } from "@/lib/flight/hold";
import { whenCalm } from "./calm";

const later = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const saver = (on: boolean) =>
  Object.defineProperty(navigator, "connection", { value: { saveData: on }, configurable: true });

beforeEach(() => {
  vi.useFakeTimers();
  saver(false);
  document.body.innerHTML = '<div class="kp-place" data-painted></div>';
});
afterEach(() => vi.useRealTimers());

it("fetches one thing after another once the landscape is up", async () => {
  document.body.innerHTML = '<div class="kp-place"></div>';
  const order: string[] = [];
  const stop = whenCalm([
    async () => void order.push("first"),
    () => Promise.reject(new Error("offline")),
    async () => void order.push("last"),
  ]);
  await later(5000);
  expect(order).toEqual([]);
  document.querySelector(".kp-place")!.toggleAttribute("data-painted", true);
  await later(5000);
  expect(order).toEqual(["first", "last"]);
  stop();
});

it("waits while a quiz or an exam is open", async () => {
  const closed = show({}, "front");
  const step = vi.fn(async () => {});
  const stop = whenCalm([step]);
  await later(60_000);
  expect(step).not.toHaveBeenCalled();
  closed();
  await later(3000);
  expect(step).toHaveBeenCalledOnce();
  stop();
});

it("fetches nothing on a connection that saves data, nor after the page has gone", async () => {
  const step = vi.fn(async () => {});
  saver(true);
  whenCalm([step]);
  await later(60_000);
  saver(false);
  whenCalm([step])();
  await later(60_000);
  expect(step).not.toHaveBeenCalled();
});
