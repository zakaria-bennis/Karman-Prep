// @vitest-environment jsdom
import { existsSync } from "node:fs";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BigFlame, SIZES, StreakFlame, sizeFor } from "./StreakFlame";

let still = false;
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => still }));

const leap = vi.fn();
beforeEach(() => {
  still = false;
  leap.mockClear();
  window.localStorage.clear();
  HTMLElement.prototype.animate = leap;
});
afterEach(cleanup);
const src = () => document.querySelector("img")?.getAttribute("src");

describe("the streak's flame", () => {
  it("is an ember on a short streak and grows to a roaring flame", () => {
    const sizes = [0, 1, 2, 3, 6, 7, 13, 14, 29, 30, 200].map((days) => sizeFor(days).name);
    expect(sizes.join(" ")).toBe(
      "ember ember ember small small middle middle large large roar roar"
    );
  });

  it("has a moving and a still picture for every size", () => {
    for (const { name } of SIZES)
      for (const end of ["", "-still"])
        for (const big of ["", "big-"])
          expect(existsSync(`public/images/streak/${big}${name}${end}.webp`)).toBe(true);
  });

  it("burns low until the day's first task, then leaps up once", () => {
    const { rerender, unmount } = render(<StreakFlame days={6} kept={false} leaps />);
    expect(document.querySelector("[data-low]")).not.toBeNull();
    expect(leap).not.toHaveBeenCalled();
    rerender(<StreakFlame days={7} kept leaps />);
    expect(document.querySelector("[data-low]")).toBeNull();
    expect(src()).toBe("/images/streak/middle.webp");
    expect(leap).toHaveBeenCalledTimes(1);
    unmount();
    render(<StreakFlame days={7} kept leaps />);
    expect(leap).toHaveBeenCalledTimes(1);
  });

  it("leaps on Today only, so another page never spends the day's leap", () => {
    render(<StreakFlame days={7} kept />);
    expect(leap).not.toHaveBeenCalled();
    expect(window.localStorage.length).toBe(0);
  });

  it("drawn large, throws sparks once it burns, and lies cold and still with no streak", () => {
    const { rerender } = render(<BigFlame days={19} kept />);
    expect(src()).toBe("/images/streak/big-large.webp");
    expect(document.querySelectorAll("i").length).toBeGreaterThan(0);
    rerender(<BigFlame days={1} kept />);
    expect(src()).toBe("/images/streak/big-ember.webp");
    expect(document.querySelectorAll("i")).toHaveLength(0);
    rerender(<BigFlame days={0} kept={false} />);
    expect(src()).toBe("/images/streak/big-ember-still.webp");
    expect(document.querySelector("[data-out]")).not.toBeNull();
    cleanup();
    still = true;
    render(<BigFlame days={40} kept />);
    expect(src()).toBe("/images/streak/big-roar-still.webp");
    expect(document.querySelectorAll("i")).toHaveLength(0);
  });

  it("holds still when motion is turned off", () => {
    still = true;
    render(<StreakFlame days={7} kept leaps />);
    expect(src()).toBe("/images/streak/middle-still.webp");
    expect(leap).not.toHaveBeenCalled();
  });
});
