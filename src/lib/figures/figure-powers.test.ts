import { describe, expect, it } from "vitest";
import { raiseCarets, withRaisedPowers } from "./figure-powers";

describe("raiseCarets", () => {
  it("raises a whole-number power, bare or braced, and a negative one", () => {
    expect(raiseCarets("y = x^2")).toBe("y = x²");
    expect(raiseCarets("2^{10} and n^3")).toBe("2¹⁰ and n³");
    expect(raiseCarets("10^-2")).toBe("10⁻²");
  });

  it("leaves LaTeX, ranges and plain words alone", () => {
    expect(raiseCarets("$x^2$")).toBe("$x^2$");
    expect(raiseCarets("\\(x^{2}\\)")).toBe("\\(x^{2}\\)");
    expect(raiseCarets("10 - 20")).toBe("10 - 20");
    expect(raiseCarets("x^n")).toBe("x^n");
  });
});

describe("withRaisedPowers", () => {
  const plane = {
    version: "figure-spec/1",
    type: "plane",
    title: "Graph of y = x^2",
    parts: [{ kind: "function", id: "f", latex: "y=x^2" }],
    labels: [{ text: "y = x^2", on: "f" }],
    marks: [],
    frame: { x: [-3, 3], y: [0, 9], xLabel: "x", yLabel: "x^2" },
  };

  it("raises the powers a figure shows and keeps a function's own latex", () => {
    const shown = withRaisedPowers(plane) as typeof plane;
    expect(shown.title).toBe("Graph of y = x²");
    expect(shown.labels[0].text).toBe("y = x²");
    expect(shown.frame.yLabel).toBe("x²");
    expect(shown.parts[0].latex).toBe("y=x^2");
    // the stored figure is not changed
    expect(plane.labels[0].text).toBe("y = x^2");
  });

  it("raises a table's headings, cells and note, in a list of figures too", () => {
    const table = {
      version: "figure-spec/1",
      type: "table",
      parts: [
        {
          kind: "table",
          id: "t",
          header: ["n", "n^2"],
          rows: [["3", "3^2 = 9"]],
          note: "n^2 means n times n",
          groups: [{ label: "x^3", span: 2 }],
        },
      ],
      labels: [],
      marks: [],
    };
    const [shown] = withRaisedPowers([table]) as (typeof table)[];
    expect(shown.parts[0].header).toEqual(["n", "n²"]);
    expect(shown.parts[0].rows).toEqual([["3", "3² = 9"]]);
    expect(shown.parts[0].note).toBe("n² means n times n");
    expect(shown.parts[0].groups[0].label).toBe("x³");
  });

  it("adds no keys and passes through what is not a figure", () => {
    const bare = { version: "figure-spec/1", type: "bar", parts: [], labels: [], marks: [] };
    expect(withRaisedPowers(bare)).toEqual(bare);
    expect(withRaisedPowers(null)).toBeNull();
    expect(withRaisedPowers("nope")).toBe("nope");
  });
});
