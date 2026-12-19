import { describe, expect, it } from "vitest";
import { classifyChoice, classifyStem } from "@/lib/calculator-transfer/classify";
import { joinMathPieces } from "./math-pieces";
import { splitMathText, type MathSegment } from "./math-segments";

// One equation, one piece of math (founder, 2026-12-17). Invented stems only: the repository is
// public. Each block is one of the ways the bank stores an equation in pieces.
const math = (text: string, equationLines = true) =>
  splitMathText(text, true, true, true, equationLines);
const pieces = (segs: MathSegment[]) => segs.filter((s) => s.kind !== "text");
const stemItems = (text: string) => [
  ...classifyStem({ text, serializedFunctionLines: true }).values(),
];

describe("(a) math spans joined only by operators, digits and spaces", () => {
  it("becomes one inline piece inside its sentence", () => {
    expect(math("If \\(3a\\) + \\(2b\\) = 14, what is the value of b?")).toEqual([
      { kind: "text", value: "If " },
      { kind: "inline", latex: "3a + 2b = 14" },
      { kind: "text", value: ", what is the value of b?" },
    ]);
  });
  it("joins a coefficient stored as plain text to its variable", () => {
    expect(pieces(math("A tank holds 25\\(m\\) + 40 liters."))).toEqual([
      { kind: "inline", latex: "25m + 40" },
    ]);
  });
  it("joins brackets around math, and an exponent stored as its own span", () => {
    expect(pieces(math("Which is a factor of 7(\\(k\\) − 2)\\(^2\\) + 5\\(k\\)?"))).toEqual([
      { kind: "inline", latex: "7(k - 2)^2 + 5k" },
    ]);
  });
  it("joins two fractions and the sign between them", () => {
    expect(pieces(math("The sum \\(\\frac{p}{5}\\) − \\(\\frac{q}{3}\\) is shown."))).toEqual([
      { kind: "inline", latex: "\\dfrac{p}{5} - \\dfrac{q}{3}" },
    ]);
  });
});

describe("(b) a relation with one side stored as plain text", () => {
  it("joins a plain left side to a math right side", () => {
    expect(pieces(math("The rule is g(n) = \\(\\sqrt{n + 9}\\). What is g(7)?"))).toEqual([
      { kind: "inline", latex: "g(n) = \\sqrt{n + 9}" },
    ]);
  });
  it("joins a plain right side to a math left side", () => {
    expect(pieces(math("Each value meets \\(\\frac{w}{4}\\) > 11 in the study."))).toEqual([
      { kind: "inline", latex: "\\dfrac{w}{4} > 11" },
    ]);
  });
  it("reads a trigonometric name as part of the equation", () => {
    expect(pieces(math("In the triangle, cosP = \\(\\frac{5}{13}\\). What is sinP?"))).toEqual([
      { kind: "inline", latex: "\\cos P = \\dfrac{5}{13}" },
    ]);
  });
});

describe("(c) and (d) the calculator gets the whole equation, with one button", () => {
  it("a definition stored in pieces is one item that defines the function", () => {
    const items = stemItems("The cost is \\(c(t)\\) = 12(\\(t\\) + 3). What is c(5)?");
    expect(items).toHaveLength(1);
    expect(items[0].kind).toBe("function");
    expect(items[0].payload.rows?.[0].replace(/\s/g, "")).toBe("c(t)=12(t+3)");
  });
  it("never sends only the last span of an equation", () => {
    const items = stemItems("The line \\(y\\) = 6\\(x\\) − 1 is graphed.");
    expect(items.map((i) => i.payload.rows?.join(";").replace(/\s/g, ""))).toEqual(["y=6x-1"]);
  });
});

describe("equation lines", () => {
  it("an equation in pieces alone on its line is drawn centered, as one block", () => {
    expect(math("\\(r\\) − 2\\(s\\) = 9\n\\(r\\) + \\(s\\) = 3\nWhat is r?")).toEqual([
      { kind: "block", latex: "r - 2s = 9" },
      { kind: "block", latex: "r + s = 3" },
      { kind: "text", value: "What is r?" },
    ]);
  });
  it("an equation inside a sentence stays inline", () => {
    const segs = math("Kim uses \\(d\\) = 3\\(h\\) + 1 to plan.\nWhat is d?");
    expect(segs.map((s) => s.kind)).toEqual(["text", "inline", "text"]);
  });
  it("without equation lines (an answer choice) a whole line stays inline", () => {
    expect(math("\\(y\\) = 2\\(x\\)", false)).toEqual([{ kind: "inline", latex: "y = 2x" }]);
  });
});

describe("(e) answer choices", () => {
  it("a choice stored in pieces gets one button with the whole equation", () => {
    const item = classifyChoice({ letter: "B", text: "\\(y\\) = \\(4x\\) − 7" }, null);
    expect(item?.payload.rows?.map((r) => r.replace(/\s/g, ""))).toEqual(["y=4x-7"]);
  });
  it("a minus sign stored outside the math goes with it", () => {
    const item = classifyChoice({ letter: "C", text: "−\\(\\frac{3}{8}\\)" }, null);
    expect(item?.payload.rows).toEqual(["-\\frac{3}{8}"]);
  });
});

describe("what is left as stored", () => {
  it("prose between spans", () => {
    expect(pieces(math("If \\(x\\) is 4 and \\(y\\) is 2, what is x?"))).toHaveLength(2);
  });
  it("a list of numbers", () => {
    expect(pieces(math("Let \\(n\\) = 2, 4, 6 be the terms."))).toEqual([
      { kind: "inline", latex: "n" },
    ]);
  });
  it("two numbers stored touching, which cannot be read", () => {
    expect(pieces(math("The model is m(t) = 2,500\\(0.9^t\\).")).map((s) => s.latex)).toEqual([
      "0.9^t",
    ]);
  });
  it("a unit in brackets", () => {
    expect(pieces(math("It holds 30 liters (\\(\\text{L}\\)) of water."))).toEqual([
      { kind: "inline", latex: "\\text{L}" },
    ]);
  });
  it("a number and a variable with a space between them", () => {
    expect(pieces(math("It has exactly 3 \\(x\\)-intercepts."))).toEqual([
      { kind: "inline", latex: "x" },
    ]);
  });
  it("a coordinate pair is joined whole, never in part", () => {
    expect(pieces(math("The point (4, 1 − \\(c\\)) is on the line."))).toEqual([
      { kind: "inline", latex: "(4, 1 - c)" },
    ]);
  });
  it("Reading and Writing text (no math options) is never joined", () => {
    expect(splitMathText("Pay \\(5\\) + 2 now.", false, true, true)).toEqual([
      { kind: "text", value: "Pay " },
      { kind: "inline", latex: "5" },
      { kind: "text", value: " + 2 now." },
    ]);
  });
});

describe("never joined (review, 2026-12-18)", () => {
  it("across italic and underline markers", () => {
    expect(pieces(math("If \\(y = 3x + 2\\) <i>and</i> \\(x = 1\\), what?"))).toEqual([
      { kind: "inline", latex: "y = 3x + 2" },
      { kind: "inline", latex: "x = 1" },
    ]);
    expect(pieces(math("Is [[u]]\\(k\\)[[/u]] + 2 more?")).map((s) => s.latex)).toEqual(["k"]);
  });
  it("with a unit word", () => {
    for (const unit of ["km", "kg", "ft", "in", "mi", "m", "g"])
      expect(pieces(math(`It is 100 ${unit} - \\(x\\) ${unit} long.`))).toEqual([
        { kind: "inline", latex: "x" },
      ]);
  });
  it("with a hyphen glued to a word", () => {
    expect(pieces(math("Pick a non-\\(x\\) value."))).toEqual([{ kind: "inline", latex: "x" }]);
  });
  it("with a label (Option A, Step 1)", () => {
    expect(pieces(math("Option A - \\(x\\) and Step 1 - \\(y\\) and Figure 2 + \\(z\\)."))).toEqual(
      [
        { kind: "inline", latex: "x" },
        { kind: "inline", latex: "y" },
        { kind: "inline", latex: "z" },
      ]
    );
  });
  it("when the second of two touching spans starts with a sign", () => {
    expect(pieces(math("The sum 3 + \\(a\\)\\(-b\\) is shown."))).toEqual([
      { kind: "inline", latex: "a" },
      { kind: "inline", latex: "-b" },
    ]);
  });
  it("onto a $$ block, and never hoisted beside one", () => {
    expect(math("$$x$$ + \\(y\\) is it")).toEqual([
      { kind: "block", latex: "x" },
      { kind: "text", value: " + " },
      { kind: "inline", latex: "y" },
      { kind: "text", value: " is it" },
    ]);
    expect(math("$$x$$ \\(y\\) = 2").filter((s) => s.kind === "block")).toHaveLength(1);
  });
  it("keeps a reviewed function line's style when it is part of the run", () => {
    expect(
      joinMathPieces([
        { kind: "inline", latex: "f(x) = 2x", sourceFunction: true },
        { kind: "text", value: " + 3 is it" },
      ])
    ).toEqual([
      { kind: "inline", latex: "f(x) = 2x + 3", sourceFunction: true },
      { kind: "text", value: " is it" },
    ]);
  });
  it("still joins a number after a word that introduces math", () => {
    expect(pieces(math("The equation 0.4\\(r\\) + 2 = 6 holds."))).toEqual([
      { kind: "inline", latex: "0.4r + 2 = 6" },
    ]);
  });
  it("still joins a sign written onto its number", () => {
    expect(pieces(math("If −\\(x\\) − \\(2y\\) = 5, what?"))).toEqual([
      { kind: "inline", latex: "-x - 2y = 5" },
    ]);
  });
});

describe("a typed caret", () => {
  it("leaves the exponent of words as stored instead of joining it to the next span", () => {
    expect(math("g(t) = 9(4)^(t/3)\\(w\\)", false)).toEqual([
      { kind: "text", value: "g(t) = 9(4)^(t/3)" },
      { kind: "inline", latex: "w" },
    ]);
  });
});
