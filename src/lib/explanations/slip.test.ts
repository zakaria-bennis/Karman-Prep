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

  it("finds a slip the guide rounds up when the answer box cuts it", () => {
    expect(slipNamed(["12.46"], "12.45")).toBe("12.46"); // 12.459
    expect(slipNamed(["-10.82"], "-10.81")).toBe("-10.82"); // -10.816
    expect(slipNamed(["175.9"], "175.8")).toBe("175.9"); // 175.862
    expect(slipNamed(["175.9"], "175.7")).toBeUndefined();
    expect(slipNamed(["17.9"], "17.8")).toBeUndefined();
    expect(slipNamed(["12.46"], "12.47")).toBeUndefined();
    expect(slipNamed(["12.46"], "12.44")).toBeUndefined();
  });

  it("finds a slip given to the nearest tenth when the student types more digits", () => {
    expect(slipNamed(["77.8"], "77.78")).toBe("77.8");
    expect(slipNamed(["-12.2"], "-12.24")).toBe("-12.2");
    expect(slipNamed(["77.8"], "77.86")).toBeUndefined();
    expect(slipNamed(["77.8"], "77.7")).toBeUndefined();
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
