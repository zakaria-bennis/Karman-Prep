// @vitest-environment jsdom
// The tabs' code comes one at a time, never on a line that can barely carry the page, and at once under a finger.
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { got, tab } = vi.hoisted(() => {
  const got = { names: [] as string[], release: [] as (() => void)[] };
  const tab = (name: string) => () => (got.names.push(name), { default: () => null });
  return { got, tab };
});
vi.mock("next/dynamic", () => ({ default: () => () => null }));
vi.mock("./play/usePlay", () => ({
  preloadPlay: () => (got.names.push("play"), new Promise<void>((r) => got.release.push(r))),
}));
vi.mock("./SkillPage", tab("skill"));
vi.mock("./Progress", tab("progress"));
vi.mock("./MistakeLog", tab("mistakes"));
vi.mock("./Rewards", tab("rewards"));
vi.mock("./Settings", tab("settings"));
vi.mock("./Chat", tab("chat"));
vi.mock("./Schedule", tab("schedule"));
vi.mock("./trial/TrialOffer", tab("offer"));
vi.mock("@/components/plans/plan-fonts", () => ({ fetchPlanFonts: () => {} }));
import { preloadTabs } from "./lazyTabs";

let stop = () => {};
beforeEach(() => {
  got.names.length = got.release.length = 0;
  vi.useFakeTimers();
});
afterEach(() => {
  stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("waits for one to arrive before it asks for the next", async () => {
  stop = preloadTabs();
  expect(got.names).toEqual([]);
  await vi.advanceTimersByTimeAsync(5000);
  expect(got.names).toEqual(["play"]);
  got.release[0]();
  await vi.advanceTimersByTimeAsync(300);
  expect(got.names).toEqual(["play", "skill"]);
});

it("asks for nothing ahead on a slow line, but for a tab the moment a finger lands on it", async () => {
  vi.stubGlobal("navigator", { connection: { effectiveType: "2g" } });
  document.body.innerHTML = `<nav aria-label="Portal"><button aria-label="Progress"><i></i></button></nav>`;
  stop = preloadTabs();
  await vi.advanceTimersByTimeAsync(5000);
  expect(got.names).toEqual([]);
  document.querySelector("i")!.dispatchEvent(new Event("pointerdown", { bubbles: true }));
  await vi.advanceTimersByTimeAsync(50);
  expect(got.names).toEqual(["progress"]);
});
