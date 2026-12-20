import { describe, expect, it } from "vitest";
import { isSidewaysFunctionTable } from "@/lib/figures/engine/checks";

describe("isSidewaysFunctionTable (founder, 2026-12-20: x / f(x) tables stand upright)", () => {
  it("flags an x row over an f(x) row", () => {
    expect(
      isSidewaysFunctionTable({
        rows: [
          ["\\(x\\)", "\\(-7\\)", "\\(0\\)", "\\(5\\)"],
          ["\\(f(x)\\)", "\\(-\\dfrac{1}{9}\\)", "\\(-\\dfrac{1}{2}\\)", "\\(\\dfrac{1}{3}\\)"],
        ],
      })
    ).toBe(true);
    expect(
      isSidewaysFunctionTable({
        rows: [
          ["$t$", "1", "2"],
          ["$h(t)$", "3", "4"],
        ],
      })
    ).toBe(true);
  });
  it("leaves upright tables and two-way tables alone", () => {
    expect(
      isSidewaysFunctionTable({
        header: ["$x$", "$f(x)$"],
        rows: [
          ["1", "2"],
          ["3", "4"],
        ],
      })
    ).toBe(false);
    expect(
      isSidewaysFunctionTable({
        rows: [
          ["On campus", "31", "16"],
          ["Off campus", "23", "6"],
        ],
      })
    ).toBe(false);
  });
});
