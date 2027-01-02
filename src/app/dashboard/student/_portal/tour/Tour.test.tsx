// @vitest-environment jsdom
// The first-run tour: it runs once, Skip and Escape close it, the last stop opens the trial offer for
// a Free student only, and a stop whose target is not on the screen still works.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

const m = vi.hoisted(() => ({ openTrialOffer: vi.fn(), offer: null as string | null }));
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => true }));
vi.mock("../trial/offerStore", () => ({
  openTrialOffer: m.openTrialOffer,
  useTrialOffer: () => m.offer,
}));

import { PRO_PLAN, PRO_TRIAL } from "@/lib/marketing/offer";
import Tour, { START_DELAY, restartTour } from "./Tour";
import { holeFor, placeCard } from "./place";
import { WORDS, stopsFor } from "./steps";
import { TOUR_KEY } from "./tourStore";

/** The portal's menu as StudentNav draws it; `away` items are the ones a phone's bar has turned out. */
function Menu({ items, away = [] }: { items: string[]; away?: string[] }) {
  return (
    <nav aria-label="Portal">
      <ul>
        {items.map((name) => (
          <li key={name} data-item data-out={away.includes(name) || undefined}>
            <button type="button" aria-label={name} />
          </li>
        ))}
      </ul>
    </nav>
  );
}
const ALL = ["Library", "Progress", "Mistake Log", "Rewards"];

const show = (showTrial: boolean, items: string[] | null = ALL, away: string[] = []) =>
  render(
    <>
      {items && <Menu items={items} away={away} />}
      <button type="button">Outside</button>
      <Tour enabled showTrial={showTrial} />
    </>
  );
const settle = () => act(() => void vi.advanceTimersByTime(START_DELAY + 1));
const card = () => screen.queryByRole("dialog");
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const title = () => screen.getByRole("heading").textContent;
const spotlight = () => screen.getByTestId("tour-spotlight");

describe("the first-run tour", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    restartTour();
    m.offer = null;
    m.openTrialOffer.mockClear();
    // jsdom lays nothing out: give the menu and its buttons a place on the screen
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
      this: HTMLElement
    ) {
      const on = this.closest("nav") !== null && this.tagName === "BUTTON";
      const box = on
        ? { left: 12, top: 100, width: 48, height: 48 }
        : this.tagName === "NAV"
          ? { left: 0, top: 0, width: 72, height: 700 }
          : { left: 0, top: 0, width: 0, height: 0 };
      return {
        ...box,
        x: box.left,
        y: box.top,
        right: box.left + box.width,
        bottom: box.top + box.height,
        toJSON: () => box,
      } as DOMRect;
    });
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("walks a Free student through the menu and ends on the trial", () => {
    show(true);
    expect(card()).toBeNull();
    settle();
    expect(card()).not.toBeNull();
    expect(title()).toBe("Library");
    expect(screen.getByText("Step 1 of 5")).toBeTruthy();
    expect(spotlight().dataset.centered).toBeUndefined();
    expect(spotlight().style.width).toBe("52px");
    for (const next of ["Progress", "Mistake Log", "Rewards", "Free trial"]) {
      press(WORDS.next);
      expect(title()).toBe(next);
    }
    // the trial stop points at nothing: its card is said from the middle
    expect(spotlight().dataset.centered).toBe("true");
    expect(screen.queryByRole("button", { name: WORDS.next })).toBeNull();
    press("Start my free trial");
    expect(m.openTrialOffer).toHaveBeenCalledWith("tour");
    expect(card()).toBeNull();
    expect(localStorage.getItem(TOUR_KEY)).toBe("1");
  });

  it("a double tap on Next goes one step, and no step is missed", () => {
    show(true);
    settle();
    const tap = (detail: number) =>
      fireEvent.click(screen.getByRole("button", { name: WORDS.next }), {
        detail,
        clientX: 50,
        clientY: 50,
      });
    tap(1);
    tap(2);
    expect(title()).toBe("Progress");
    tap(1);
    tap(2);
    expect(title()).toBe("Mistake Log");
  });

  it("runs once, until Settings asks for it again", () => {
    const first = show(false);
    settle();
    press(WORDS.skip);
    expect(card()).toBeNull();
    first.unmount();
    show(false);
    settle();
    expect(card()).toBeNull();
    act(() => restartTour());
    settle();
    expect(title()).toBe("Library");
  });

  it("Skip closes it without opening the trial, and focus goes back where it was", () => {
    show(true);
    const outside = screen.getByRole("button", { name: "Outside" });
    outside.focus();
    settle();
    expect(document.activeElement).toBe(card());
    press(WORDS.skip);
    expect(card()).toBeNull();
    expect(m.openTrialOffer).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(outside);
  });

  it("Escape closes it, and Tab stays inside the card", () => {
    show(true);
    settle();
    fireEvent.keyDown(window, { key: "Tab" });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: WORDS.skip }));
    screen.getByRole("button", { name: WORDS.next }).focus();
    fireEvent.keyDown(window, { key: "Tab" });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: WORDS.skip }));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(card()).toBeNull();
    expect(localStorage.getItem(TOUR_KEY)).toBe("1");
    expect(m.openTrialOffer).not.toHaveBeenCalled();
  });

  it("a paying student has no trial stop: the last button is Done", () => {
    show(false);
    settle();
    expect(screen.getByText("Step 1 of 4")).toBeTruthy();
    for (let i = 0; i < 3; i++) press(WORDS.next);
    expect(title()).toBe("Rewards");
    expect(screen.queryByRole("button", { name: WORDS.skip })).toBeNull();
    press(WORDS.done);
    expect(card()).toBeNull();
    expect(m.openTrialOffer).not.toHaveBeenCalled();
  });

  it("with no menu on the screen, the main stops are said from the middle and the rest left out", () => {
    show(true, null);
    settle();
    expect(title()).toBe("Library");
    expect(screen.getByText("Step 1 of 3")).toBeTruthy();
    expect(spotlight().dataset.centered).toBe("true");
    expect(spotlight().style.width).toBe("0px");
    press(WORDS.next);
    expect(title()).toBe("Progress");
    press(WORDS.next);
    expect(title()).toBe("Free trial");
  });

  it("leaves out the items a phone's bar keeps under More", () => {
    show(false, ALL, ["Mistake Log", "Rewards"]);
    settle();
    expect(screen.getByText("Step 1 of 2")).toBeTruthy();
    press(WORDS.next);
    expect(title()).toBe("Progress");
    expect(screen.getByRole("button", { name: WORDS.done })).toBeTruthy();
  });

  it("a target that leaves the screen mid-tour falls back to the middle", () => {
    const { rerender } = show(false);
    settle();
    rerender(
      <>
        {null}
        <button type="button">Outside</button>
        <Tour enabled showTrial={false} />
      </>
    );
    press(WORDS.next);
    expect(title()).toBe("Progress");
    expect(spotlight().dataset.centered).toBe("true");
  });

  it("waits while it is held back or the trial offer is open", () => {
    const held = render(<Tour enabled={false} showTrial />);
    settle();
    expect(card()).toBeNull();
    held.unmount();
    m.offer = "first-visit";
    render(<Tour enabled showTrial />);
    settle();
    expect(card()).toBeNull();
  });
});

describe("the tour's words", () => {
  const stops = stopsFor(true);
  it("has five stops at most, the trial last and only when asked for", () => {
    expect(stops.length).toBeLessThanOrEqual(5);
    expect(stops[stops.length - 1].id).toBe("trial");
    expect(stopsFor(false).some((s) => s.id === "trial")).toBe(false);
  });
  it("keeps the house rules", () => {
    for (const s of stops) {
      expect(s.title.trim().split(/\s+/).length).toBeLessThanOrEqual(2);
      expect(s.say).not.toMatch(/[—–]| - |\bcard\b|the work|practis/i);
      expect(s.say.match(/[.!?](\s|$)/g)?.length).toBe(1);
    }
    expect(WORDS.trial).toBe("Start my free trial");
  });
  it("takes the trial's length and the plan's name from offer.ts", () => {
    const trial = stops[stops.length - 1].say;
    expect(trial).toContain(`${PRO_TRIAL.days} days`);
    expect(trial).toContain(PRO_PLAN.name);
  });
});

describe("where the card goes", () => {
  const cardSize = { w: 340, h: 180 };
  it("stays inside a 375 px phone, above an item of the bottom bar", () => {
    const view = { w: 375, h: 667 };
    const hole = holeFor({ left: 160, top: 590, width: 56, height: 56 }, view);
    const at = placeCard(hole, { w: 351, h: 180 }, view);
    expect(at.x).toBeGreaterThanOrEqual(12);
    expect(at.x + 351).toBeLessThanOrEqual(375 - 12);
    expect(at.y + 180).toBeLessThanOrEqual(hole.y);
  });
  it("sits to the right of an item of the desktop rail", () => {
    const view = { w: 1440, h: 900 };
    const hole = holeFor({ left: 28, top: 120, width: 48, height: 48 }, view);
    const at = placeCard(hole, cardSize, view);
    expect(at.x).toBeGreaterThanOrEqual(hole.x + hole.w);
    expect(at.y).toBeGreaterThanOrEqual(12);
  });
  it("ends at the closed rail's edge, though the row under it is wider", () => {
    const rail = { left: 12, top: 12, right: 84, bottom: 777 };
    const hole = holeFor({ left: 24, top: 76, width: 140, height: 48 }, { w: 1440, h: 789 }, rail);
    expect(hole.x + hole.w).toBe(84);
  });
  it("stands under the page's name, never on it", () => {
    const view = { w: 1280, h: 700 };
    const hole = holeFor({ left: 24, top: 76, width: 48, height: 48 }, view);
    const name = { x: 100, y: 16, w: 80, h: 34 };
    expect(placeCard(hole, { w: 340, h: 284 }, view, name).y).toBeGreaterThanOrEqual(50 + 8);
  });
  it("goes to the middle with no target, and never off the screen", () => {
    expect(placeCard(null, cardSize, { w: 1000, h: 800 })).toEqual({ x: 330, y: 310 });
    const tiny = placeCard(null, cardSize, { w: 320, h: 150 });
    expect(tiny).toEqual({ x: 12, y: 12 });
  });
});
