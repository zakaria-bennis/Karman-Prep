// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { followPage, outOfSight, watchHand, type Hand } from "./follow-page";

beforeEach(() => void vi.useFakeTimers({ now: 10_000 }));
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = "";
});

/** A page 500 high around a panel; the calculator's place ends at `low` in it. */
function phone(low: number, panel = "") {
  document.body.innerHTML = `<div style="overflow-y:auto"><div data-explanation-panel="" ${panel}>
    <div><div data-calculator-walk=""></div></div></div></div>`;
  const page = document.body.firstElementChild as HTMLElement;
  const frame = page.querySelector<HTMLElement>("[data-calculator-walk]")!;
  const at = { low, up: 0, high: 300 };
  const box = (top: number, bottom: number) =>
    ({ top, bottom, height: bottom - top }) as unknown as DOMRect;
  page.getBoundingClientRect = () => box(0, 500);
  frame.getBoundingClientRect = () => box(at.low - at.high - at.up, at.low - at.up);
  frame.parentElement!.getBoundingClientRect = frame.getBoundingClientRect;
  Object.defineProperty(page, "clientHeight", { value: 500 });
  Object.defineProperty(page, "scrollHeight", { get: () => at.low + 100 });
  Object.defineProperty(page, "scrollTop", { get: () => at.up });
  const moves: ScrollToOptions[] = [];
  page.scrollBy = ((o: ScrollToOptions) => {
    moves.push(o);
    at.up += o.top ?? 0;
    page.dispatchEvent(new Event("scroll"));
  }) as typeof page.scrollBy;
  const hand: Hand = { at: -Infinity, away: false };
  /** The student's own scroll; a browser moves the page before it tells of the hand. */
  const scrollTo = (up: number) => {
    at.up = up;
    page.dispatchEvent(new Event("touchmove", { bubbles: true }));
    page.dispatchEvent(new Event("scroll"));
  };
  return { frame, at, moves, hand, scrollTo };
}

describe("the page around the calculator", () => {
  it("comes down to the calculator for the first line already", () => {
    const { frame, moves, hand } = phone(700);
    expect(outOfSight(frame)).toBe(true);
    followPage(frame, hand, false);
    vi.advanceTimersByTime(8000);
    expect(moves).toEqual([{ top: 210, behavior: "smooth" }]);
    expect(outOfSight(frame)).toBe(false);
  });

  it("does not glide with reduced motion, and stays where the calculator is whole", () => {
    const far = phone(700);
    followPage(far.frame, far.hand, true);
    vi.advanceTimersByTime(8000);
    expect(far.moves).toEqual([{ top: 210, behavior: "auto" }]);
    const whole = phone(480);
    followPage(whole.frame, whole.hand, false);
    vi.advanceTimersByTime(8000);
    expect(whole.moves).toEqual([]);
  });

  it("comes down again when a longer reason has pushed the calculator down", () => {
    const { frame, at, moves, hand } = phone(560);
    followPage(frame, hand, false);
    vi.advanceTimersByTime(300);
    at.low = 640;
    vi.advanceTimersByTime(8000);
    expect(moves.map((m) => m.top)).toEqual([70, 80]);
  });

  it("waits for the student's hand, and never brings back who has scrolled up", () => {
    const { frame, moves, hand, scrollTo } = phone(700);
    const stop = watchHand(frame, hand);
    scrollTo(40); // reading on, downward
    followPage(frame, hand, false);
    vi.advanceTimersByTime(600);
    expect(moves).toEqual([]);
    vi.advanceTimersByTime(1000);
    expect(moves.map((m) => m.top)).toEqual([170]);
    scrollTo(20);
    expect(hand.away).toBe(true);
    followPage(frame, hand, false);
    vi.advanceTimersByTime(8000);
    expect(moves).toHaveLength(1);
    scrollTo(205); // back at the calculator by hand
    expect(hand.away).toBe(false);
    stop();
  });

  it("still follows after a small move up that left the calculator whole in sight", () => {
    const { frame, at, moves, hand } = phone(700);
    const stop = watchHand(frame, hand);
    followPage(frame, hand, false);
    vi.advanceTimersByTime(8000);
    // the browser tells of the wheel first, and only then moves the page
    document.body.dispatchEvent(new Event("wheel", { bubbles: true }));
    at.up = 205;
    frame.closest("[style]")!.dispatchEvent(new Event("scroll"));
    expect(hand.away).toBe(false);
    at.low = 790; // a longer reason on the next line
    followPage(frame, hand, false);
    vi.advanceTimersByTime(8000);
    expect(moves.map((m) => m.top)).toEqual([210, 95]);
    stop();
  });

  it("comes down again when the phone is turned", () => {
    const turned = new EventTarget();
    vi.stubGlobal("matchMedia", () => turned);
    const { frame, at, moves, hand } = phone(480);
    const stop = followPage(frame, hand, false);
    vi.advanceTimersByTime(20_000);
    at.low = 700;
    turned.dispatchEvent(new Event("change"));
    vi.advanceTimersByTime(1000);
    expect(moves.map((m) => m.top)).toEqual([210]);
    stop();
    at.low = 900;
    turned.dispatchEvent(new Event("change"));
    vi.advanceTimersByTime(1000);
    expect(moves).toHaveLength(1);
    vi.unstubAllGlobals();
  });

  it("is not moved by a walk among other questions that nobody looks at", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const { frame, at, moves, hand } = phone(900, 'data-flow=""');
    followPage(frame, hand, false);
    vi.advanceTimersByTime(2000);
    expect(moves).toEqual([]);
    at.up = 150;
    vi.advanceTimersByTime(2000);
    expect(moves.map((m) => m.top)).toEqual([260]);
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    expect(outOfSight(phone(900, 'data-flow=""').frame)).toBe(false);
    vi.unstubAllGlobals();
  });
});
