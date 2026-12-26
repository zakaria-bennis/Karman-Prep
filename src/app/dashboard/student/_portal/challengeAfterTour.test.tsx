// @vitest-environment jsdom
// A new student's tour goes first, and the day's challenge comes up once it is over: the two were on the
// screen together, the challenge dimmed under the tour with buttons that could not be pressed (2026-12-25).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => true }));
vi.mock("./portalData", () => ({
  usePortalData: () => ({ today: { challengeDone: false } }),
  useStreak: () => 0,
}));
vi.mock("./play/usePlay", () => ({
  usePlay: () => ({ layer: null, play: vi.fn(), playing: null }),
}));
vi.mock("./HomeworkHero", () => ({ HeroFlight: () => null }));
vi.mock("./homeworkMotion", () => ({ calm: () => true, finish: vi.fn() }));

import { LibraryChallenge } from "./HomeworkChallenge";
import Tour, { START_DELAY, restartTour } from "./tour/Tour";
import { WORDS } from "./tour/steps";
import { markTourDone } from "./tour/tourStore";
import { closeTrialOffer } from "./trial/offerStore";

const open = (free = false, tours = true) =>
  render(
    <>
      <LibraryChallenge intro={0} tours={tours} />
      <Tour enabled={tours} showTrial={free} />
    </>
  );
const settle = () => act(() => void vi.advanceTimersByTime(START_DELAY + 1));
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const challenge = () => screen.queryByRole("dialog", { name: "Today's challenge question" });
const tour = () => screen.queryByRole("dialog", { name: "Library" });

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  restartTour();
  closeTrialOffer();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the day's challenge and the first-run tour", () => {
  it("a new student has the tour alone, and the challenge once it is skipped", () => {
    open();
    expect(challenge()).toBeNull();
    settle();
    expect(tour()).toBeTruthy();
    expect(challenge()).toBeNull();
    press(WORDS.skip);
    expect(tour()).toBeNull();
    expect(challenge()).toBeTruthy();
  });

  it("the challenge comes after the last stop too", () => {
    open();
    settle();
    while (screen.queryByRole("button", { name: WORDS.next })) {
      expect(challenge()).toBeNull();
      press(WORDS.next);
    }
    press(WORDS.done);
    expect(challenge()).toBeTruthy();
  });

  it("the trial offer the tour ends with is waited for", () => {
    open(true);
    settle();
    while (screen.queryByRole("button", { name: WORDS.next })) press(WORDS.next);
    press(WORDS.trial);
    expect(challenge()).toBeNull();
    act(() => closeTrialOffer());
    expect(challenge()).toBeTruthy();
  });

  it("a student who leaves in the middle of the tour still gets the challenge that day", () => {
    const first = open();
    settle();
    first.unmount();
    open();
    settle();
    press(WORDS.skip);
    expect(challenge()).toBeTruthy();
  });

  it("a student who has had the tour, or gets none, has the challenge at once", () => {
    markTourDone();
    open();
    expect(challenge()).toBeTruthy();
    cleanup();
    localStorage.clear();
    restartTour();
    open(false, false);
    expect(challenge()).toBeTruthy();
  });
});
