// @vitest-environment jsdom
// How sharp the lake may be, found out of sight (Sharpness.fit), and when more pixels are taken.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Sharpness } from "./sharpness";

const DESK = { start: 1_300_000, max: 3_000_000, min: 200_000, slowMs: 16, fastMs: 7 };
const make = () => new Sharpness(DESK, DESK, undefined, { phone: DESK, desk: DESK });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["performance"] });
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Tries on a card that takes this long for a million pixels, until the size is found. */
function found(msPerMillion: number) {
  const sharp = make();
  sharp.over = true;
  for (let tries = 1; tries < 20; tries++)
    if (sharp.fit(() => vi.advanceTimersByTime((sharp.budget / 1e6) * msPerMillion)))
      return { tries, budget: sharp.budget, ms: (sharp.budget / 1e6) * msPerMillion };
  throw new Error("never found");
}

describe("the size for the lake", () => {
  it("is right the first time on an ordinary card", () => {
    expect(found(8)).toMatchObject({ tries: 1, budget: DESK.start });
  });
  it("grows out of sight on a strong card, so it need not while it is watched", () => {
    expect(found(1).budget).toBe(DESK.max);
  });
  it("is only ever made smaller for a visitor who is there already", () => {
    const sharp = make();
    sharp.over = true;
    expect(sharp.fit(() => vi.advanceTimersByTime(1), false)).toBe(true);
    for (let n = 0; n < 2; n++)
      expect(sharp.fit(() => vi.advanceTimersByTime(40), false)).toBe(false);
    expect(sharp.budget).toBeLessThan(DESK.start);
  });
  it("goes back to the last size that was quick enough", () => {
    /* quick at the start, too slow one step further */
    const sharp = make();
    sharp.over = true;
    const takes = (ms: number) => sharp.fit(() => vi.advanceTimersByTime(ms));
    expect(takes(5)).toBe(false);
    expect(takes(30)).toBe(false);
    expect(takes(30)).toBe(true);
    expect(sharp.budget).toBeCloseTo(DESK.start);
  });
  it("lets one slow try pass, since the card may only have woken up", () => {
    const sharp = make();
    sharp.over = true;
    expect(sharp.fit(() => vi.advanceTimersByTime(60))).toBe(false);
    expect(sharp.budget).toBe(DESK.start);
  });
  it("does not grow past where it began while it is watched", () => {
    const sharp = make();
    sharp.over = true;
    for (let i = 0; i < 24 * 40; i++)
      sharp.draw(
        () => vi.advanceTimersByTime(1),
        () => {}
      );
    expect(sharp.budget).toBe(DESK.start);
  });
  it("gets smaller on a weak card, and never smaller than the least", () => {
    expect(found(20).ms).toBeLessThanOrEqual(DESK.slowMs);
    expect(found(500).budget).toBe(DESK.min);
  });
});

it("the valley takes more pixels only while the visitor stands", () => {
  const sharp = make();
  const pictures = (n: number) => {
    for (let i = 0; i < n; i++)
      sharp.draw(
        () => vi.advanceTimersByTime(1),
        () => {}
      );
  };
  sharp.onWay = true;
  pictures(24 * 5);
  expect(sharp.budget).toBe(DESK.start);
  sharp.onWay = false;
  pictures(24);
  expect(sharp.budget).toBe(DESK.start * 1.25);
});

describe("a device that fewer pixels no longer help", () => {
  const draws = (msPerPicture: number, n: number) => {
    const sharp = make();
    for (let i = 0; i < n; i++)
      sharp.draw(
        () => vi.advanceTimersByTime(msPerPicture),
        () => {}
      );
    return sharp;
  };
  it("says so, once it is at its fewest and still slow", () => {
    expect(draws(40, 100).strained).toBe(false);
    const sharp = draws(40, 600);
    expect(sharp.budget).toBe(DESK.min);
    expect(sharp.strained).toBe(true);
  });
  it("never says so on one that is quick enough", () => {
    expect(draws(10, 2000).strained).toBe(false);
  });
});
