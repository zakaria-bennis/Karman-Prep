import { describe, expect, it, vi } from "vitest";
import { judgePieces, numberText, type Piece } from "./pieces";
import { truthOf } from "./truth";

vi.mock("server-only", () => ({}));

const steps = [
  { math: "4x=22+6=28", say: "Add 6 to both sides of the equation." },
  { math: "x=28\\div 4=7", say: "Divide both sides by 4." },
  { math: "2x=2(7)=14", say: "The question asks for \\(2x\\), so multiply 7 by 2." },
];
const truth = truthOf({
  text: "If $4x - 6 = 22$, what is the value of $2x$?",
  choices: ["$7$", "$8$", "$14$", "$28$"],
  steps,
});
const written = (...math: string[]): Piece[] => math.map((m) => ({ math: m, from: "writing" }));
const judge = (p: Piece[], picked = "8", correct = "14") =>
  judgePieces(p, truth, steps, { picked, correct });
const kinds = (p: Piece[]) => judge(p).pieces.map((x) => x.is);

describe("work as it really comes", () => {
  it("neat lines: the wrong one, what it should be, and what came from it", () => {
    const { pieces } = judge(written("4x-6=22", "4x=16", "x=4", "2x=8"));
    expect(pieces.map((p) => p.is)).toEqual(["right", "wrong", "after", "after"]);
    expect(pieces[1]).toMatchObject({
      should: { left: "4x", right: "28" },
      say: "Add 6 to both sides of the equation.",
    });
  });

  it("scattered: the slip is the one at the solution's earliest step, wherever it was read", () => {
    const { pieces } = judge(written("2x=8", "x=4", "4x-6=22", "4x=16"));
    expect(pieces.map((p) => `${p.math} ${p.is}`)).toEqual([
      "4x-6=22 right",
      "4x=16 wrong",
      "x=4 after",
      "2x=8 after",
    ]);
  });

  it("a line put right moves the slip on to the next step, not to the last line", () => {
    const { pieces } = judge(written("4x=28", "2x=8", "x=4"));
    expect(pieces.map((p) => `${p.math} ${p.is}`)).toEqual([
      "4x=28 right",
      "x=4 wrong",
      "2x=8 after",
    ]);
  });

  it("scattered: right pieces stay right whatever stands above them", () => {
    expect(kinds(written("2x=14", "x=7", "4x-6=22", "28\\div 4=7"))).toEqual(
      Array(4).fill("right")
    );
  });

  it("numbers alone, words and other letters are left alone", () => {
    expect(kinds(written("16", "n=3", "area"))).toEqual(["unsure", "unsure", "unsure"]);
  });

  it("a piece that starts with = is never called wrong: what it went on from is a guess", () => {
    expect(kinds(written("22+6", "=28", "=30"))).toEqual(["unsure", "right", "unsure"]);
  });

  it("wrong arithmetic is found wherever it is", () => {
    const { pieces } = judge(written("28\\div 4=6", "4x=28"));
    expect(pieces[0]).toMatchObject({ is: "wrong", should: { right: "7" } });
  });

  it("an erased piece counts like any other", () => {
    expect(judge([{ math: "4x=16", from: "erased" }]).pieces[0].is).toBe("wrong");
  });
});

describe("the calculator", () => {
  const row = (math: string, from: "calculator" | "deleted" = "calculator"): Piece => ({
    math,
    from,
  });
  it("an equation typed wrong is held against the question's", () => {
    expect(judge([row("4x+6=22", "deleted")]).pieces[0]).toMatchObject({
      is: "wrong",
      should: { given: "4x - 6 = 22" },
    });
  });
  it("typed wrong and then right is no mistake; nor is a try", () => {
    expect(kinds([row("4x+6=22", "deleted"), row("4x-6=22")])).toEqual(["unsure", "right"]);
    expect(kinds([row("x=4"), row("y=16"), row("22-6")])).toEqual(["unsure", "unsure", "unsure"]);
  });
  it("a function graphed as y is a right copy of the question's", () => {
    const f = truthOf({ text: "$f(x) = x^2 - 6x + 4$ has what minimum?", choices: [], steps: [] });
    const { pieces } = judgePieces([{ math: "y=x^{2}-6x+4", from: "deleted" }], f, [], {
      picked: "3",
      correct: "-5",
    });
    expect(pieces[0].is).toBe("right");
  });

  it("the wrong point read off a graph", () => {
    const t = truthOf({
      text: "What is the minimum value of $f(x)=x^2-6x+4$?",
      choices: ["$-5$", "$3$", "$4$", "$6$"],
      steps: [{ math: "f(3)=-5", say: "" }],
    });
    const say = (picked: string) =>
      judgePieces([row("y=x^2-6x+4")], t, [], { picked, correct: "$-5$" }).point;
    expect(say("$3$")).toEqual({
      read: "the x-coordinate of the vertex",
      asked: "the y-coordinate of the vertex",
    });
    expect(say("$4$")?.read).toBe("the y-intercept");
    expect(say("$6$")).toBeNull();
  });
});

describe("figures and circles", () => {
  const right = truthOf({
    text: "In right triangle $ABC$, $AB = 6$ and $BC = 8$. What is $AC$?",
    choices: ["$10$", "$14$"],
    steps: [
      { math: "AC^2=6^2+8^2=100", say: "" },
      { math: "AC=10", say: "" },
    ],
  });
  it("a circle's center and radius", () => {
    const circle = truthOf({
      text: "A circle has the equation $x^2+y^2-6x+4y=12$.",
      choices: [],
      steps: [{ math: "(x-3)^2+(y+2)^2=25", say: "Complete the square." }],
    });
    const is = (m: string) =>
      judgePieces(written(m), circle, [], { picked: "", correct: "" }).pieces[0].is;
    expect(is("(x-3)^2+(y+2)^2=25")).toBe("right");
    expect(is("(x+3)^2+(y-2)^2=25")).toBe("wrong");
    expect(is("(x-3)^2+(y+2)^2=12")).toBe("wrong");
  });
  it("sides named by their ends", () => {
    const is = (m: string) =>
      judgePieces([{ math: m, from: "figure" }], right, [], { picked: "", correct: "" }).pieces[0]
        .is;
    expect(is("BC=8")).toBe("right");
    expect(is("BC=6")).toBe("wrong");
    expect(is("AC=14")).toBe("wrong");
  });
});

it("writes numbers as a student would", () => {
  expect([7, -3, 5 / 3, 8.660254].map(numberText)).toEqual(["7", "-3", "\\frac{5}{3}", "8.66"]);
});
