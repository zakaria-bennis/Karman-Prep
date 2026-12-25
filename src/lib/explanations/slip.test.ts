import { describe, expect, it } from "vitest";
import { slipNamed } from "./slip";

describe("the slip a typed answer stands for", () => {
  it("finds a fraction by its decimal, whole or cut to the answer box", () => {
    expect(slipNamed(["8", "31/4"], "7.75")).toBe("31/4");
    expect(slipNamed(["131/21"], "6.238")).toBe("131/21");
  });

  it("finds a slip the guide rounds when the student types more of it", () => {
    expect(slipNamed(["5.73", "6.24"], "6.238")).toBe("6.24");
    expect(slipNamed(["5.72"], "5.727")).toBe("5.72"); // cut, not rounded
    expect(slipNamed(["-0.67"], "-0.667")).toBe("-0.67");
  });

  it("prefers the exact slip, and keeps other numbers apart", () => {
    expect(slipNamed(["6.24", "6.238"], "6.238")).toBe("6.238");
    expect(slipNamed(["6.24"], "6.23")).toBeUndefined();
    expect(slipNamed(["6.24"], "6.251")).toBeUndefined();
    expect(slipNamed(["0.67"], "-0.667")).toBeUndefined();
    expect(slipNamed(["6.2"], "6.238")).toBeUndefined();
    expect(slipNamed(["6.24"], "x")).toBeUndefined();
  });
});
