import { describe, expect, it } from "vitest";
import { onlySums } from "./only-sums";

type Lines = Parameters<typeof onlySums>[0];
const walk = (...rows: { line?: string; why: string }[]) => rows as unknown as Lines;

describe("a calculator that shows only values", () => {
  it("keeps the graph hidden when a typed row is called a line", () => {
    expect(onlySums(walk({ line: "2\\cdot3", why: "The same value as the first line." }))).toBe(
      true
    );
    expect(onlySums(walk({ line: "\\frac{4+5}{3}", why: "Type it all in one line." }))).toBe(true);
    expect(onlySums(walk({ line: "g(2)", why: "Type it in the next line." }))).toBe(true);
  });

  it("keeps the graph hidden when a line of the figure is named", () => {
    expect(
      onlySums(walk({ line: "2k+5k\\sim180", why: "The angles make the line \\(t\\)." }))
    ).toBe(true);
  });

  it("shows the graph when a curve is drawn or read", () => {
    const f = { line: "f(x)=x^{2}-4", why: "Type the function." };
    expect(onlySums(walk(f, { line: "f(2)", why: "The calculator shows 0." }))).toBe(true);
    expect(onlySums(walk(f, { line: "f(2)", why: "The curve crosses the axis." }))).toBe(false);
    expect(onlySums(walk({ line: "y=2x+1", why: "Type the equation." }))).toBe(false);
  });
});
