// @vitest-environment jsdom
// The time trial's bars and its pace line are on one scale, and the line never leaves the panel
// (2026-12-28: after a fast round it was drawn above it).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PaceBars } from "./PaceBars";

afterEach(cleanup);

const PACE = 95; // 1:35, the SAT's pace in Math
const LIMIT = 35 * 60;

/** Each bar's height and the line's place, as shares (%) of the box they stand in. */
function drawn(seconds: number[]) {
  const { container } = render(
    <PaceBars
      answers={seconds.map((s) => ({ ok: true, seconds: s }))}
      trial={{
        testPace: PACE,
        usedSeconds: seconds.reduce((a, b) => a + b, 0),
        limitSeconds: LIMIT,
        accuracy: 1,
      }}
    />
  );
  const line = container.querySelector<HTMLElement>("[data-pace]")!;
  const bars = [...container.querySelectorAll<HTMLElement>("[data-bar]")];
  expect(bars).toHaveLength(seconds.length);
  // one box for all of them, or equal shares would not be equal heights
  expect(bars.every((b) => b.parentElement === line.parentElement)).toBe(true);
  return { bars: bars.map((b) => parseFloat(b.style.height)), line: parseFloat(line.style.bottom) };
}

describe("the pace line", () => {
  const cases: [string, number[]][] = [
    ["every answer fast", Array.from({ length: 22 }, () => 2)],
    ["every answer at the SAT's pace", Array.from({ length: 22 }, () => PACE)],
    ["slow and fast answers mixed", [20, 45, 94, 95, 96, 120, 180, 30]],
    ["one answer far over the pace", [20, 30, 1700, 60, 94, 96]],
    ["a question with no time", [0, 40, 100]],
  ];
  it.each(cases)("%s: inside the box, over the faster bars and under the slower", (_, seconds) => {
    const { bars, line } = drawn(seconds);
    expect(line).toBeGreaterThan(0);
    expect(line).toBeLessThanOrEqual(100);
    expect(Math.max(...bars)).toBeLessThanOrEqual(100);
    seconds.forEach((s, i) => expect(Math.sign(bars[i] - line)).toBe(Math.sign(s - PACE)));
    // the same seconds are the same height, for a bar and for the line
    seconds.forEach((s, i) => expect(bars[i] / line).toBeCloseTo(s / PACE, 6));
  });

  it("measures the bars and the line in the same height, on every screen", () => {
    const css = readFileSync(join(__dirname, "activityEnd.module.css"), "utf8");
    const rules = (selector: string) =>
      [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .filter(([, name]) => name.replace(/\/\*[\s\S]*?\*\//g, "").trim() === selector)
        .map(([, , body]) => body);
    const plot = rules(".plot");
    // written once, so no screen size gives it another height
    expect(plot).toHaveLength(1);
    const height = Number(/(?:^|\s)height: (\d+)px/.exec(plot[0])?.[1]);
    expect(plot[0]).toContain("position: relative");
    // a bar is a share of the box without its padding, the line of the box with it
    expect(plot[0]).not.toMatch(/padding|border/);
    expect(rules(".plot > i").join()).not.toMatch(/margin|padding/);
    expect(rules(".plot > span").join()).not.toMatch(/margin|padding/);
    // the shortest bar shown stays under the line even when one answer takes the whole round
    const shortest = Number(/min-height: (\d+)px/.exec(rules(".plot > span")[0])?.[1]);
    expect(shortest).toBeLessThan((PACE / LIMIT) * height);
  });
});
