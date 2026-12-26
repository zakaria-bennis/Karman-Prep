import { describe, expect, it, vi } from "vitest";
import { checkWork } from "./check";

vi.mock("server-only", () => ({}));

const wrongAt = (lines: string[], givens: string[] = []) => checkWork(lines, { givens }).first;

describe("right work is never called wrong", () => {
  const RIGHT: [string, string[], string[]?][] = [
    ["a linear equation", ["3x+7=31", "3x=31-7", "3x=24", "x=8", "5x=5(8)", "5x=40"], ["3x+7=31"]],
    ["both sides", ["5x-3=2x+9", "3x=12", "x=4"]],
    ["fractions", ["\\frac{x}{3}+2=5", "\\frac{x}{3}=3", "x=9"]],
    ["two cases", ["x^2-5x+6=0", "(x-2)(x-3)=0", "x-2=0", "x-3=0", "x=2", "x=3"]],
    ["only the length that can be", ["x^2+6^2=10^2", "x^2+36=100", "x^2=64", "x=8"]],
    ["squaring gives one more", ["\\sqrt{x+6}=x", "x+6=x^2", "x^2-x-6=0", "x=3"]],
    ["elimination", ["2x=6", "x=3", "3+y=5", "y=2"], ["x+y=5", "x-y=1"]],
    ["substitution", ["y=2x+1", "3x+2x+1=16", "5x=15", "x=3", "y=2(3)+1", "y=7"], ["3x+y=16"]],
    ["a second given written later", ["x+y=5", "x-y=1", "2x=6"]],
    ["rounding", ["x^2=75", "x=\\sqrt{75}", "x=8.66"]],
    ["arithmetic", ["10^2-6^2=64", "\\sqrt{64}=8", "0.2\\cdot 45=9"]],
    ["an inequality", ["-2x+3>11", "-2x>8", "x<-4"]],
    ["a simplification", ["2(x+3)-4", "=2x+6-4", "=2x+2"]],
    ["words and names", ["area of base", "f(2)=9", "x=4"]],
    ["a formula", ["A=\\pi r^2", "A=\\pi(5)^2", "A=25\\pi"], ["r=5"]],
    ["a proportion", ["\\frac{3}{4}=\\frac{x}{20}", "4x=60", "x=15"]],
    ["two sizes", ["|p|+61=65", "|p|=4", "p=4", "p=-4"]],
    ["no solution", ["3x+2(-\\frac{3}{2}x+2)=6", "3x-3x+4=6", "4=6"]],
    ["two limits", ["5400+250n>8650", "5400+250n<9650", "3250<250n<4250"]],
    ["percents", ["44\\%+9\\%=53\\%"]],
    ["a formula turned around", ["z=\\frac{(x+5)y}{6}"], ["y=\\frac{6z}{x+5}"]],
    ["cases with nothing before them", ["x=0", "x-2=0", "x+6=0"]],
    ["renaming", ["x=8", "a=3", "b=12"]],
  ];
  it.each(RIGHT)("%s", (_, lines, givens) => expect(wrongAt(lines, givens)).toBeNull());
});

describe("the first wrong line is found", () => {
  it("a number added when it should be subtracted, and what it should have been", () => {
    expect(checkWork(["3x+7=31", "3x=38", "x=12.67"], { givens: ["3x+7=31"] })).toMatchObject({
      first: 1,
      should: 24,
      from: { of: "work", index: 0 },
    });
  });
  const WRONG: [string, string[], number, number | null, string[]?][] = [
    ["copied wrong", ["3x+7=13"], 0, 31, ["3x+7=31"]],
    ["only the first term multiplied", ["2(x+3)=14", "2x+3=14"], 1, 11],
    ["only one side divided", ["4x=20", "x=20"], 1, 5],
    ["arithmetic", ["x=8", "5\\cdot 8=45"], 1, 40],
    ["a square root of a sum", ["x^2+36=100", "x+6=10"], 1, null],
    ["the sign of a factor", ["x^2-5x+6=0", "(x+2)(x+3)=0"], 1, null],
    ["elimination", ["2x=4"], 0, 6, ["x+y=5", "x-y=1"]],
    ["the inequality not turned", ["-2x>8", "x>-4"], 1, null],
    ["a simplification", ["2(x+3)-4", "=2x+3-4"], 1, null],
    ["a formula turned around", ["z=\\frac{(x+7)y}{6}"], 0, null, ["y=\\frac{6z}{x+5}"]],
    ["the end of a chain", ["5(8)+2", "=40+2=44"], 1, 42],
    ["percents", ["44\\%+9\\%=55\\%"], 0, 0.53],
    ["the last letter", ["x=3", "y=2(3)+1", "y=8"], 2, 7, ["y=2x+1"]],
  ];
  it.each(WRONG)("%s", (_, lines, first, should, givens) => {
    const found = checkWork(lines, { givens });
    expect(found.first).toBe(first);
    if (should === null) expect(found.should).toBeNull();
    else expect(found.should).toBeCloseTo(should, 6);
  });

  it("a wrong start is found against the worked solution", () => {
    const solution = ["3x+7=31", "x=8", "5x=40"];
    expect(checkWork(["x=9"], { givens: ["5x"], solution }).should).toBeCloseTo(8);
    // a letter the question never uses may be anything
    expect(checkWork(["n=9"], { givens: ["5x"], solution: ["n=8"] }).first).toBeNull();
    expect(checkWork(["5x=45"], { givens: ["3x+7=31"], solution }).should).toBeCloseTo(40);
  });
});
