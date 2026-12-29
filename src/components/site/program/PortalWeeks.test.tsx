// @vitest-environment jsdom
// The parent portal over the nine weeks: one week's pictures arrive with the page, the others after it has loaded,
// and a pressed week is the one shown and told.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

let still = false;
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => still }));
import PortalWeeks from "./PortalWeeks";

const weeks = [
  { week: 2, score: 1240, shot: "week-2" },
  { week: 6, score: 1400, shot: "week-6" },
  { week: 9, score: 1530, shot: "week-9" },
];
const show = () =>
  render(
    <PortalWeeks
      title="The portal"
      sees={["The score"]}
      weeks={weeks}
      target={1330}
      words={{
        alt: "Week {week}: {score} of {target}",
        today: "The day in week {week}",
        week: "Week {n}",
        toGo: "{n} to go",
        past: "{n} past",
      }}
    />
  );
const shots = (c: HTMLElement) =>
  new Set([...c.querySelectorAll("img")].map((i) => i.src.match(/week-\d/)?.[0]));

beforeEach(() => {
  still = false;
  vi.useFakeTimers();
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(private seen: (e: { isIntersecting: boolean }[]) => void) {}
      observe() {
        this.seen([{ isIntersecting: true }]);
      }
      disconnect() {}
    }
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("fetches the first week with the page and the others once it has loaded", async () => {
  const { container } = show();
  expect([...shots(container)]).toEqual(["week-2"]);
  await act(() => vi.advanceTimersByTimeAsync(700));
  expect(shots(container).size).toBe(3);
});

it("shows and tells the pressed week", async () => {
  const { container } = show();
  await act(async () => void fireEvent.click(screen.getByRole("button", { name: /Week 9/ })));
  expect(screen.getByRole("button", { name: /Week 9/ })).toHaveAttribute("aria-pressed", "true");
  const on = [...container.querySelectorAll<HTMLImageElement>("img[data-on]")];
  expect(on.length).toBeGreaterThan(0);
  expect(on.every((i) => i.src.includes("week-9"))).toBe(true);
  expect(screen.getAllByAltText("Week 9: 1530 of 1330").length).toBeGreaterThan(0);
  expect(screen.getAllByAltText("The day in week 9").length).toBeGreaterThan(0);
});

it("passes the weeks once by itself, and stops at a press on the week already up", async () => {
  const at = () => screen.getByRole("button", { pressed: true }).textContent;
  const { unmount } = show();
  await act(() => vi.advanceTimersByTimeAsync(3300));
  expect(at()).toContain("Week 6");
  unmount();
  show();
  await act(async () => void fireEvent.click(screen.getByRole("button", { name: /Week 2/ })));
  await act(() => vi.advanceTimersByTimeAsync(20_000));
  expect(at()).toContain("Week 2");
});

it("stands on the last week with less motion", async () => {
  still = true;
  show();
  await act(async () => {});
  expect(screen.getByRole("button", { name: /Week 9/ })).toHaveAttribute("aria-pressed", "true");
});
